import { SNOW_PLACES } from './snow-places.js';

export const models = {
  gfs_global: 'GFS', ecmwf_ifs025: 'ECMWF', icon_global: 'ICON', gem_global: 'GEM',
};
export const keys = Object.keys(models);
export const step = 6;
// Additional lowland and valley samples use the provider's elevation lookup.
const extra = [
  ['Franklin',35.18,-83.38], ['Bryson City',35.43,-83.45], ['Andrews',35.2,-83.82],
  ['Hendersonville',35.32,-82.46], ['Marion',35.68,-82.01], ['Burnsville',35.92,-82.3],
  ['Sparta',36.51,-81.12], ['Wilkesboro',36.15,-81.15], ['Mount Airy',36.5,-80.61],
  ['Shelby',35.29,-81.54], ['Statesville',35.78,-80.89], ['Salisbury',35.67,-80.47],
  ['Monroe',34.99,-80.55], ['Asheboro',35.71,-79.81], ['Rockingham',34.94,-79.77],
  ['Southern Pines',35.17,-79.39], ['Sanford',35.48,-79.18], ['Burlington',36.1,-79.44],
  ['Eden',36.49,-79.77], ['Roxboro',36.39,-78.98], ['Henderson',36.33,-78.4],
  ['Roanoke Rapids',36.46,-77.65], ['Ahoskie',36.29,-76.98], ['Edenton',36.06,-76.61],
  ['Plymouth',35.87,-76.75], ['Swan Quarter',35.4,-76.33], ['Morehead City',34.72,-76.73],
  ['Jacksonville',34.75,-77.43], ['Goldsboro',35.38,-77.99], ['Clinton',35,-78.32],
  ['Lumberton',34.62,-79.01], ['Whiteville',34.34,-78.7],
];
export const points = [...SNOW_PLACES, ...extra.map(([name,lat,lon]) =>
  ({name,lat,lon,id:name.toLowerCase().replaceAll(' ','-')}))];

// Hourly snow and precipitation are amounts in the preceding hour.
// Never count the initialization hour or bridge missing intervals.
export function frames(hourly, base) {
  const start = hourly.time.indexOf(base);
  if (start < 0) throw Error('Mismatched time axis');
  const series = [];
  let total = 0;
  for (let i=start+step; i<hourly.time.length; i+=step) {
    function sum(field, divisor) {
      let value = 0;
      for (let j=i-step+1; j<=i; j++) {
        const v = hourly[field]?.[j];
        if (hourly.time[j] !== base+(j-start)*3600 || !Number.isFinite(v) || v<0) return null;
        value += v;
      }
      return value/divisor;
    }
    const snow = sum('snowfall',2.54);
    total = total === null || snow === null ? null : total+snow;
    const temp = hourly.time[i] === base+(i-start)*3600 ? hourly.temperature_2m?.[i] : null;
    series.push([total,snow,sum('precipitation',25.4),Number.isFinite(temp) ? temp*1.8+32 : null]
      .map(v => v === null ? null : +v.toFixed(4)));
  }
  return series;
}

export function sample(data,id,index,layer,source) {
  const values = keys.map(k => data[k]?.[id]?.[index]?.[layer] ?? null);
  const valid = values.filter(Number.isFinite);
  const value = source === 'blend'
    ? (valid.length ? valid.reduce((a,b)=>a+b,0)/valid.length : null)
    : values[keys.indexOf(source)];
  return {value, values, count:valid.length};
}
