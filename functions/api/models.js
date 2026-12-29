import { cached, upstream, json } from '../snow-common.js';
import { models, points, frames } from '../../assets/model-core.js';

export async function onRequestGet(context) {
  const model = new URL(context.request.url).searchParams.get('model');
  if (!Object.hasOwn(models,model)) return json({error:'Unknown model'},400);
  const hour = Math.floor(Date.now()/3600000);
  const elapsed = hour % 6;
  const base = (hour-elapsed)*3600;
  return cached(context,'models-v1-'+model+'-'+base,21600,async () => {
    const batches = [];
    for (let i=0; i<points.length; i+=16) {
      const group = points.slice(i,i+16);
      const params = {
        latitude: group.map(p=>p.lat).join(','), longitude: group.map(p=>p.lon).join(','),
        hourly:'snowfall,precipitation,temperature_2m', timeformat:'unixtime', timezone:'GMT',
        past_hours:elapsed, forecast_hours:384-elapsed, models:model,
      };
      if (group.every(p=>Number.isFinite(p.elevation))) params.elevation = group.map(p=>p.elevation).join(',');
      batches.push(upstream('https://api.open-meteo.com/v1/forecast',params).then(rows => {
        if (rows.length !== group.length) throw Error('Location count mismatch');
        return group.map((p,j)=>[p.id,frames(rows[j].hourly,base)]);
      }));
    }
    const results = await Promise.allSettled(batches);
    const entries = results.flatMap(r=>r.status==='fulfilled' ? r.value : []);
    if (!entries.length) throw Error('Model unavailable');
    return {base, partial:entries.length!==points.length, series:Object.fromEntries(entries)};
  });
}
