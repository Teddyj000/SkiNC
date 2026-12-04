// Natural snowfall model estimates, not snow depth or observations.
const H=3600,D=86400;
export function seasonWindow(now=new Date()){
 const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'numeric'}).formatToParts(now);
 const y=+p.find(x=>x.type==='year').value,m=+p.find(x=>x.type==='month').value,sy=m>=10?y:y-1;
 // October 1 and May 1 fall in Eastern daylight time under current US rules.
 const start=Date.UTC(sy,9,1,4)/1000,end=Date.UTC(sy+1,4,1,4)/1000,asOf=Math.floor(now.getTime()/3600000)*H;
 return {start,end,asOf,through:Math.min(asOf,end),label:sy+'–'+String(sy+1).slice(-2)};
}

export function hourlySnow(row){
 const map=new Map(),times=row?.hourly?.time,values=row?.hourly?.snowfall,unit=row?.hourly_units?.snowfall;
 if(!Array.isArray(times)||!Array.isArray(values)||!['cm','inch','in'].includes(unit))return map;
 for(let i=0;i<times.length;i++){
  const t=times[i],v=values[i];
  if(Number.isInteger(t)&&t%H===0&&Number.isFinite(v)&&v>=0)map.set(t,unit==='cm'?v/2.54:v);
 }
 return map;
}

export function sumSnowHours(map,start,end){
 // Snowfall timestamps describe the preceding hour: (start,end].
 if(!Number.isInteger(start)||!Number.isInteger(end)||end<start||start%H||end%H)return null;
 let total=0;
 for(let t=start+H;t<=end;t+=H){const v=map.get(t);if(!Number.isFinite(v)||v<0)return null;total+=v;}
 return total;
}

export function accumulatePast(recent,archive,w,seam){
 const combined=new Map();
 for(const [t,v] of archive)if(t<seam)combined.set(t,v);
 for(const [t,v] of recent)if(t>=seam)combined.set(t,v);
 return {last24:sumSnowHours(recent,w.asOf-24*H,w.asOf),last3:sumSnowHours(recent,w.asOf-72*H,w.asOf),last7:sumSnowHours(recent,w.asOf-168*H,w.asOf),season:sumSnowHours(combined,w.start,w.through)};
}

export async function loadSnowTotalsData(locations,now=new Date(),fetcher=fetch){
 const w=seasonWindow(now),seam=Math.floor(w.asOf/D)*D-13*D,date=t=>new Date(t*1000).toISOString().slice(0,10);
 const query={latitude:locations.map(x=>x.lat).join(','),longitude:locations.map(x=>x.lon).join(','),elevation:locations.map(x=>x.elevation).join(','),timezone:'GMT',timeformat:'unixtime',hourly:'snowfall'};
 async function model(url,extra){
  const r=await fetcher(url+'?'+new URLSearchParams({...query,...extra}),{headers:{accept:'application/json'},signal:AbortSignal.timeout(22000)});
  if(!r.ok)throw Error('Weather model returned '+r.status);
  const d=await r.json(),rows=Array.isArray(d)?d:[d];
  if(rows.length!==locations.length)throw Error('Incomplete location response');
  return rows.map(hourlySnow);
 }
 // Fourteen past days overlap the archive cutover by a day. Use each hour only once.
 const needsArchive=w.start+H<seam;
 const [recent,archive]=await Promise.allSettled([model('https://api.open-meteo.com/v1/forecast',{past_days:'14',forecast_days:'1'}),needsArchive?model('https://archive-api.open-meteo.com/v1/archive',{start_date:date(w.start),end_date:date(Math.min(w.through,seam-H))}):Promise.resolve(locations.map(()=>new Map()))]);
 const errors=[];
 if(recent.status==='rejected')errors.push('recent model');
 if(archive.status==='rejected')errors.push('historical archive');
 const items=locations.map((loc,i)=>({id:loc.id,...accumulatePast(recent.status==='fulfilled'?recent.value[i]:new Map(),archive.status==='fulfilled'?archive.value[i]:new Map(),w,seam)}));
 return {source:'Open-Meteo historical and recent hourly models',kind:'retrospective-model-not-measured',fetchedAt:now.toISOString(),asOf:new Date(w.asOf*1000).toISOString(),seasonStart:new Date(w.start*1000).toISOString(),seasonThrough:new Date(w.through*1000).toISOString(),seasonLabel:w.label,errors,items};
}
