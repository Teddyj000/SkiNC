import { $, api, shell, stamp, lastPlace, query } from './ui.js';
import { points, models, keys, sample, step } from './model-core.js';
import { mapView, palettes, scales } from './model-map.js';

const layers=['Total snowfall','6h snowfall','6h precipitation','Temperature'];
const options=obj=>Object.entries(obj).map(([id,name])=>`<option value="${id}">${name}</option>`).join('');
shell(`<section class="wrap lab">
  <div class="lab-title"><h1>Forecast models</h1><span id="origin">Gathering forecasts…</span></div>
  <div id="loading" role="status">Loading GFS, ECMWF, ICON and GEM…</div>
  <div id="viewer" hidden>
    <div class="console">
      <div class="selectors">
        <select id="source" aria-label="Forecast model">${options({blend:'SkiNC Blend',...models})}</select>
        <select id="layer" aria-label="Weather layer">${options(layers)}</select>
        <select id="view" aria-label="Map area">${options({state:'North Carolina',west:'Mountains',high:'High Country',central:'Piedmont',east:'Coast'})}</select>
      </div>
      <div class="when"><b id="lead"></b><strong id="valid"></strong><span id="range"></span></div>
      <canvas id="field" role="img" aria-label="Forecast map. Use the location menu below for point values."></canvas>
      <div id="legend"></div>
      <div class="timeline">
        <button id="back" aria-label="Back six hours">−6h</button>
        <button id="play">Play</button>
        <button id="next" aria-label="Forward six hours">+6h</button>
        <input type="range" min="0" step="1" id="slider" aria-label="Forecast time">
      </div>
      <div id="jumps"></div>
    </div>
    <p id="coverage"></p>
    <div class="compare">
      <select id="point" aria-label="Compare models at location">${options(Object.fromEntries([...points].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>[p.id,p.name])))}</select>
      <div id="values"></div>
    </div>
    <details><summary>How the blend and map work</summary>
      <p>SkiNC averages models that cover the selected location, layer and time, giving each equal weight. Each snowfall total uses complete model histories from the displayed start. Totals can fall when a model drops out. A single remaining model is shown as-is. A dash means missing data.</p>
      <p>Forecasts via <a href="https://open-meteo.com/">Open-Meteo</a> use NOAA GFS Global, ECMWF IFS 0.25°, DWD ICON Global and Canadian GEM Global. The common start is rounded down to a six-hour UTC boundary. Model runs can differ. Six-hour amounts end at the displayed time. Precipitation includes the water equivalent of snow. Snowfall excludes settling and melting.</p>
      <p>Shading interpolates nearby samples across 64 locations. Dots are forecast points. Dark gaps indicate missing coverage. Zoom adds geographic detail only. For distant storms, compare the pattern across models and check back as the forecast changes.</p>
    </details>
  </div>
</section>`);

const point=$('point'), source=$('source'), layer=$('layer'), view=$('view'), slider=$('slider');
point.value=points.find(p=>p.id===query.get('place'))?.id || lastPlace().id;
let timer,base,draw,data={},frames=[],index=11;
const format=v=>v===null?'—':layer.value==='3'?Math.round(v)+'°F':
  (v>0 && v<(layer.value==='2'?.01:.1)?(layer.value==='2'?'<0.01':'<0.1'):v.toFixed(layer.value==='2'?2:1))+'″';
const at=i=>base+(i+1)*step*3600;

function render(){
  const row=frames[index], h=(index+1)*step;
  slider.value=index;
  slider.setAttribute('aria-valuetext',stamp(at(index)));
  $('lead').textContent='+'+h+'h';
  $('valid').textContent=stamp(at(index));
  $('range').textContent=h>168?'Long range · low confidence':h>72?'Medium range':'Short range';
  const here=row[points.findIndex(p=>p.id===point.value)];
  const valid=row.filter(p=>p.value!==null);
  const active=keys.filter((k,i)=>row.some(p=>p.values[i]!==null));
  const coverage=source.value==='blend'?active.map(k=>models[k]).join(' + '):models[source.value];
  $('coverage').textContent=valid.length
    ? `${coverage} · ${valid.length}/${points.length} points · Interpolated shading · Tap a dot to compare`
    : 'No coverage at this time. Choose an earlier frame or another model.';
  $('values').replaceChildren();
  for(const [i,k] of ['blend',...keys].entries()){
    const btn=document.createElement('button');
    const title=document.createElement('span');
    title.textContent=i?models[k]:'Blend ('+here.count+')';
    const v=i?here.values[i-1]:sample(data,point.value,index,layer.value,'blend').value;
    btn.append(title,format(v));
    btn.setAttribute('aria-pressed',source.value===k);
    btn.onclick=()=>{source.value=k; rebuild()};
    $('values').append(btn);
  }
  draw(row,+layer.value,view.value,point.value,format);
}
function stop(){
  clearInterval(timer); timer=null; $('play').textContent='Play';
}
function go(i){
  stop(); index=Math.max(0,Math.min(i,frames.length-1)); render();
}
function rebuild(){
  stop();
  const l=+layer.value;
  frames=Array.from({length:64},(_,i)=>points.map(p=>sample(data,p.id,i,l,source.value)));
  while(frames.length>1 && frames.at(-1).every(p=>p.value===null)) frames.pop();
  slider.max=frames.length-1;
  $('legend').innerHTML=scales[l].map((v,i)=>`<span style="border-color:${palettes[l][i]}">${i===0 && l===3?'&lt;10':v}${i===10?'+':''}</span>`).join('')+'<b>'+(l===3?'°F':'in')+'</b>';
  $('jumps').replaceChildren();
  for(const i of new Set([0,3,11,19,27,39,55,frames.length-1])){
    if(i>=frames.length) continue;
    const b=document.createElement('button');
    b.textContent='+'+((i+1)*step)+'h'; b.onclick=()=>go(i);
    $('jumps').append(b);
  }
  go(index);
}

async function load(){
  const results=await Promise.all(keys.map(k=>api('/api/models?model='+k).catch(()=>null)));
  base=Math.max(...results.map(r=>r?.base||0));
  if(!base) throw Error('Forecast unavailable');
  results.forEach((r,i)=>{if(r?.base===base) data[keys[i]]=r.series});
  const missing=keys.filter(k=>!data[k]).map(k=>models[k]);
  $('origin').textContent='Start · '+stamp(base)+(missing.length?' · Unavailable: '+missing.join(', '):'');
  const [geo,bounds]=await Promise.all([api('/assets/carolina.json'),api('/assets/trails/bounds.json')]);
  draw=mapView($('field'),geo,bounds,id=>{point.value=id; render()});
  $('viewer').hidden=false;
  rebuild();
  $('loading').hidden=true;
  new ResizeObserver(render).observe($('field'));
  source.onchange=layer.onchange=rebuild;
  point.onchange=view.onchange=render;
  slider.oninput=()=>go(+slider.value);
  $('back').onclick=()=>go(index-1);
  $('next').onclick=()=>go(index+1);
  $('play').onclick=()=>{
    if(timer) return stop();
    $('play').textContent='Pause';
    timer=setInterval(()=>{index=(index+1)%frames.length; render()},600);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop()});
}
load().catch(()=>{
  $('viewer').hidden=true;
  $('loading').hidden=false;
  $('origin').textContent='';
  $('loading').innerHTML='Forecast map unavailable. <button>Try again</button>';
  $('loading').querySelector('button').onclick=()=>location.reload();
});
