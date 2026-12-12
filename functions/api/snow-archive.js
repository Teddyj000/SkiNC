import {snowPlace,snowStation} from '../../assets/snow-places.js';
import {hourlySnow,loadSnowTotalsData} from '../../assets/snow-totals.js';
import {localDate,summarizeDays,parseStationDays} from '../../assets/snow-core.js';
import {json,cached,upstream} from '../snow-common.js';
const archiveURL='https://archive-api.open-meteo.com/v1/archive';
const dateUTC=t=>new Date(t*1000).toISOString().slice(0,10);
export async function onRequestGet(context){
 const params=new URL(context.request.url).searchParams,kind=params.get('kind')||'year',place=snowPlace(params.get('place')),station=snowStation(params.get('station'));
 const now=Math.floor(Date.now()/3600000)*3600,today=localDate(now),cutoff=dateUTC(now-9*86400),year=Number(params.get('year')||today.slice(0,4));
 if(!['year','annual','hourly','station','season'].includes(kind))return json({error:'Unknown archive mode'},400);
 if(kind==='station'?!station:!place)return json({error:'Unknown location or station'},400);
 if(!Number.isInteger(year)||year<1800||year>Number(today.slice(0,4)))return json({error:'Invalid year'},400);
 if(kind==='station')return cached(context,'station-v3-'+station.id+'-'+year,43200,async()=>{
  const r=await fetch('https://www.ncei.noaa.gov/pub/data/ghcn/daily/all/'+station.ghcn+'.dly',{signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('NOAA unavailable');const all=parseStationDays(await r.text());if(!all.length)throw Error('No station snow records');
  const days=all.filter(d=>d.date.startsWith(String(year)));return {kind,station,source:'NOAA GHCN-Daily station snowfall',first:all[0].date,last:all.at(-1).date,days,months:summarizeDays(days,'month'),years:summarizeDays(all,'year')};
 });
 const point={latitude:String(place.lat),longitude:String(place.lon),elevation:String(place.elevation)};
 if(kind==='season')return cached(context,'season-v3-'+place.id+'-'+now,900,async()=>{const d=await loadSnowTotalsData([place]);return {kind,source:d.source,asOf:d.seasonThrough,seasonLabel:d.seasonLabel,inches:d.items[0].season,partial:!!d.errors.length||d.items[0].season===null}});
 if(year<1940)return json({error:'ERA5 begins in 1940'},400);
 if(kind==='hourly'){
  const date=params.get('date')||'';if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'1940-01-01'||date>today)return json({error:'Invalid date'},400);
  const t=Date.parse(date+'T00:00:00Z')/1000;if(!Number.isFinite(t)||dateUTC(t)!==date)return json({error:'Invalid calendar date'},400);
  const recent=date>cutoff;
  return cached(context,'hours-v3-'+place.id+'-'+date+(recent?'-'+now:''),recent?900:43200,async()=>{
   const q={...point,timezone:'GMT',timeformat:'unixtime',hourly:'snowfall'};
   const d=recent?await upstream('https://api.open-meteo.com/v1/forecast',{...q,past_days:'14',forecast_days:'1'}):await upstream(archiveURL,{...q,models:'era5',start_date:date,end_date:dateUTC(t+86400)});
   const m=hourlySnow(d);const hours=[];for(let end=t+3600;end<=t+36*3600;end+=3600)if(end<=now&&localDate(end-1)===date)hours.push({end,inches:m.get(end)??null});
   return {kind,date,source:recent?'Open-Meteo recent weather model estimates':'ERA5 historical reanalysis via Open-Meteo',hours,partial:hours.some(h=>h.inches===null)};
  });
 }
 const start=kind==='annual'?'1940-01-01':year+'-01-01',end=kind==='annual'||year===Number(cutoff.slice(0,4))?cutoff:Math.min(year,Number(cutoff.slice(0,4)))===year?year+'-12-31':cutoff;
 if(end<start)return json({error:'ERA5 has not published this period yet. Use recent history on the dashboard.'},400);
 return cached(context,'era5-v3-'+place.id+'-'+kind+'-'+(kind==='annual'?'all':year)+'-'+end,43200,async()=>{
  const d=await upstream(archiveURL,{...point,start_date:start,end_date:end,models:'era5',daily:'snowfall_sum',timezone:'America/New_York'});
  const times=d.daily?.time,values=d.daily?.snowfall_sum,unit=d.daily_units?.snowfall_sum;
  if(!Array.isArray(times)||!Array.isArray(values)||!['cm','inch','in'].includes(unit))throw Error('Invalid archive');
  const days=times.map((date,i)=>({date,inches:Number.isFinite(values[i])&&values[i]>=0?values[i]/(unit==='cm'?2.54:1):null})).filter(d=>d.date>=start&&d.date<=end);
  if(!days.length)throw Error('Empty archive');
  return {kind,source:'ERA5 historical reanalysis via Open-Meteo',from:start,through:end,days:kind==='year'?days:undefined,months:kind==='year'?summarizeDays(days,'month'):undefined,years:kind==='annual'?summarizeDays(days,'year'):undefined};
 });
}
