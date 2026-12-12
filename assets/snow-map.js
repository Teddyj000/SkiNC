// Group screen-space forecast points, preserving the highest actual point value.
export function clusterSnowPoints(points,spacing=78){
 const valid=p=>Number.isFinite(p.value)&&p.value>=0;
 const sorted=[...points].filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).sort((a,b)=>(valid(b)?b.value:-1)-(valid(a)?a.value:-1)||String(a.id).localeCompare(String(b.id)));
 const groups=[];
 for(const p of sorted){
  const group=groups.find(g=>Math.hypot(p.x-g.anchor.x,p.y-g.anchor.y)<spacing);
  if(group)group.members.push(p);else groups.push({anchor:p,members:[p]});
 }
 return groups.map(g=>({...g,max:valid(g.anchor)?g.anchor.value:null,known:g.members.filter(valid).length,positive:g.members.filter(p=>valid(p)&&p.value>0).length,selected:g.members.some(p=>p.selected)}));
}
