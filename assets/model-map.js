import {points} from './model-core.js';

export const scales = [
  [0,.1,.5,1,2,3,6,9,12,18,24],
  [0,.1,.25,.5,1,1.5,2,3,4,6,8],
  [0,.01,.05,.1,.2,.3,.5,.75,1,1.5,2],
  [0,10,20,28,32,40,50,60,70,80,90],
];
const ice = ['#203c56','#476b94','#549fec','#45d4ff','#98f6ff','#e7ffff','#c2acff','#9462fc','#df4adf','#ff80aa','#ffdb83'];
export const palettes = [ice,ice,
  ['#203c56','#225b67','#137f88','#12ac95','#55ce87','#b8eb79','#ffdf68','#ff983f','#ef504b','#dd52b9','#f8bfee'],
  ['#8058c2','#5865dc','#337fc9','#4bb8fa','#87e7ec','#51c7ab','#84cf74','#e2d559','#ffa456','#ed6558','#c8406c']];
const merc = lat => Math.asinh(Math.tan(lat*Math.PI/180))*180/Math.PI;
const views = {
  state:[-79.9,35.25,9.7], west:[-82.56,35.77,4.3],
  high:[-81.83,36.16,.68], central:[-79.5,35.65,4.4], east:[-77.5,35.22,4.8],
};
const terrain = new Image();
if(!terrain.naturalWidth) terrain.src='/assets/trails/nc.webp';

// Cache a local inverse-distance stencil for playback. Compact support
// leaves gaps transparent when there is no nearby model coverage.
function stencil(coords,w,h,span) {
  const stride=6, ids=new Uint8Array(w*h*stride), weights=new Float32Array(ids.length);
  const limit=(w/span)**2;
  for(let y=0,n=0;y<h;y++) for(let x=0;x<w;x++,n+=stride) {
    for(let j=0;j<coords.length;j++) {
      const dx=x+.5-coords[j][0], dy=y+.5-coords[j][1], d=dx*dx+dy*dy;
      if(d>=limit) continue;
      const weight=(1-d/limit)**3/(.001+d);
      let k=n+stride-1;
      if(weight<=weights[k]) continue;
      while(k>n && weight>weights[k-1]) {
        weights[k]=weights[k-1]; ids[k]=ids[k-1]; k--;
      }
      weights[k]=weight; ids[k]=j;
    }
  }
  return (samples,layer,ctx)=>{
    const colors=palettes[layer].map(c=>parseInt(c.slice(1),16));
    const image=ctx.createImageData(w,h), pixels=image.data, thresholds=scales[layer];
    for(let n=0,i=0;i<pixels.length;i+=4,n+=stride) {
      let sum=0,mass=0;
      if(samples[ids[n]].value===null) continue;
      for(let k=n;k<n+stride && weights[k];k++){
        const v=samples[ids[k]].value;
        if(v!==null){ sum+=weights[k]*v; mass+=weights[k]; }
      }
      if(!mass) continue;
      let band=0;
      while(band+1<thresholds.length && sum/mass+1e-8>=thresholds[band+1]) band++;
      const rgb=colors[band];
      pixels[i]=rgb>>16; pixels[i+1]=(rgb>>8)&255; pixels[i+2]=rgb&255; pixels[i+3]=255;
    }
    ctx.putImageData(image,0,0);
  };
}

export function mapView(canvas,geo,bounds,select) {
  const ctx=canvas.getContext('2d'), field=document.createElement('canvas');
  let signature,paint,coords,outline,counties,project,targets=[];
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect(), x=e.clientX-r.left,y=e.clientY-r.top;
    const nearest=[...targets].sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    const hit=nearest && Math.hypot(nearest.x-x,nearest.y-y)<10 ? nearest : targets.find(t=>
      (t.label && Math.abs(t.cx-x)<t.width/2 && Math.abs(t.cy-y)<12));
    if(hit) select(hit.id);
  };
  return (samples,layer,view,selected,format)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(3,devicePixelRatio || 1);
    if(!w || !h) return;
    const key=[w,h,dpr,view].join('/');
    if(key!==signature){
      signature=key;
      canvas.width=w*dpr; canvas.height=h*dpr;
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const [lon,lat,minSpan]=views[view];
      const span=Math.max(minSpan,(view==='state'?3.7:view==='high'?.47:3.6)*w/h);
      project=(x,y)=>[w/2+(x-lon)*w/span,h/2+(merc(lat)-merc(y))*w/span];
      coords=points.map(p=>project(p.lon,p.lat));
      function path(lines){
        const result=new Path2D();
        for(const line of lines) line.forEach(([x,y],i)=>result[i?'lineTo':'moveTo'](...project(x,y)));
        return result;
      }
      outline=path(geo.outline.coordinates.flat()); counties=path(geo.counties.coordinates);
      const ratio=Math.min(960/w,540/h,dpr);
      field.width=Math.round(w*ratio); field.height=Math.round(h*ratio);
      paint=stencil(coords.map(([x,y])=>[x*ratio,y*ratio]),field.width,field.height,span);
    }
    paint(samples,layer,field.getContext('2d'));
    ctx.fillStyle='#0a1c30'; ctx.fillRect(0,0,w,h);
    function relief(alpha){
      if(!terrain.naturalWidth) return;
      const [[s,a],[n,b]]=bounds.nc, [x,y]=project(a,n),[right,bottom]=project(b,s);
      ctx.globalAlpha=alpha;
      ctx.drawImage(terrain,x,y,right-x,bottom-y);
      ctx.globalAlpha=1;
    }
    relief(.11);
    ctx.save(); ctx.clip(outline,'evenodd');
    ctx.drawImage(field,0,0,w,h);
    relief(.19);
    ctx.strokeStyle='#eefaff55'; ctx.lineWidth=.8; ctx.stroke(counties); ctx.restore();
    ctx.strokeStyle='#d1efff'; ctx.lineWidth=1.3; ctx.stroke(outline);
    targets=[];
    const priority=[selected,'beech','raleigh','asheville','charlotte','wilmington','greensboro','nags-head','murphy','boone','greenville','fayetteville'];
    const rank=id=>priority.includes(id)?priority.indexOf(id):99;
    ctx.font='bold '+(w<600?11:13)+'px DM, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    for(const p of points.map((p,i)=>({...p,i})).sort((a,b)=>rank(a.id)-rank(b.id))){
      const [x,y]=coords[p.i];
      if(x<0 || x>w || y<0 || y>h) continue;
      const label=p.name+'  '+format(samples[p.i].value);
      const width=ctx.measureText(label).width+14, cx=Math.max(width/2+2,Math.min(w-width/2-2,x));
      const cy=y<32?y+19:y-19;
      const collision=(view==='state' && rank(p.id)>11) || targets.some(t=>t.label && Math.abs(t.cx-cx)<(t.width+width)/2+5 && Math.abs(t.cy-cy)<39);
      targets.push({id:p.id,x,y,cx,cy,width,label:!collision});
    }
    for(const {id,x,y,cx,cy,width,label} of [...targets].reverse()){
      const active=id===selected;
      ctx.fillStyle=active?'#69f4ed':'white'; ctx.strokeStyle='#07192d'; ctx.lineWidth=1.5;
      ctx.beginPath(); ctx.arc(x,y,active?5:label?3.5:2,0,Math.PI*2); ctx.fill(); ctx.stroke();
      if(!label) continue;
      ctx.fillStyle=active?'#69f4ed':'#06182cdd';
      ctx.beginPath(); ctx.roundRect(cx-width/2,cy-11,width,22,6); ctx.fill();
      ctx.fillStyle=active?'#07192d':'white';
      const i=points.findIndex(p=>p.id===id);
      ctx.fillText(points[i].name+'  '+format(samples[i].value),cx,cy);
    }
  };
}
