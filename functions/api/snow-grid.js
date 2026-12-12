import {SNOW_PLACES} from '../../assets/snow-places.js';
import {hourlySnow,sumSnowHours} from '../../assets/snow-totals.js';
import {forecastHours,groupForecast,storms} from '../../assets/snow-core.js';
import {cached,upstream} from '../snow-common.js';
const H=3600;
export async function onRequestGet(context){
 const cutoff=Math.floor(Date.now()/3600000)*H;
 return cached(context,'grid-v3-'+cutoff,900,async()=>{
  const groups=[];for(let i=0;i<SNOW_PLACES.length;i+=8)groups.push(SNOW_PLACES.slice(i,i+8));
  const results=await Promise.allSettled(groups.map(async places=>{
   const data=await upstream('https://api.open-meteo.com/v1/forecast',{latitude:places.map(p=>p.lat).join(','),longitude:places.map(p=>p.lon).join(','),elevation:places.map(p=>p.elevation).join(','),timezone:'GMT',timeformat:'unixtime',hourly:'snowfall',past_days:'8',forecast_days:'8'});
   const rows=Array.isArray(data)?data:[data];if(rows.length!==places.length)throw Error('Location count mismatch');
   return places.map((p,i)=>{const map=hourlySnow(rows[i]);const future=forecastHours(map,cutoff,168),past=forecastHours(map,cutoff-168*H,168);
    return {id:p.id,past:{h1:sumSnowHours(map,cutoff-H,cutoff),h24:sumSnowHours(map,cutoff-24*H,cutoff),h72:sumSnowHours(map,cutoff-72*H,cutoff),h168:sumSnowHours(map,cutoff-168*H,cutoff)},future:{h24:sumSnowHours(map,cutoff,cutoff+24*H),h72:sumSnowHours(map,cutoff,cutoff+72*H),h168:sumSnowHours(map,cutoff,cutoff+168*H)},pastHours:past,nextHours:future,days:groupForecast(future),storms:storms(future)};});
  }));
  const items=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  if(!items.some(x=>x.past.h1!==null||x.future.h24!==null))throw Error('No valid snowfall');
  return {source:'Open-Meteo recent hourly weather models and forecast',asOf:cutoff,fetchedAt:new Date().toISOString(),partial:items.length!==SNOW_PLACES.length||items.some(x=>x.past.h168===null||x.future.h168===null),items};
 });
}
