import { LOCATIONS } from '../../assets/data.js';
import { loadSnowTotalsData } from '../../assets/snow-totals.js';
const json=(d,status=200)=>new Response(JSON.stringify(d),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':status===200?'public,max-age=300,s-maxage=900':'no-store'}});
export async function onRequestGet(context){
 const cache=globalThis.caches?.default,key=new Request(new URL('/api/snow-totals',context.request.url));
 try{const hit=await cache?.match(key);if(hit)return hit}catch{}
 try{
  const d=await loadSnowTotalsData(LOCATIONS);
  if(d.items.every(x=>[x.last24,x.last3,x.last7,x.season].every(v=>v===null)))return json({error:'Past model data unavailable'},503);
  const response=json(d);
  if(cache&&!d.errors.length&&typeof context.waitUntil==='function')context.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }catch{return json({error:'Unable to load past snowfall'},503)}
}
