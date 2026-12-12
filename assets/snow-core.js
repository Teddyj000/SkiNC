const dateFormatter=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const dateMemo=new Map();
export function localDate(t){const k=Math.floor(t/3600);if(dateMemo.has(k))return dateMemo.get(k);const p=Object.fromEntries(dateFormatter.formatToParts(new Date(t*1000)).map(x=>[x.type,x.value]));const date=p.year+'-'+p.month+'-'+p.day;if(dateMemo.size>=2048)dateMemo.clear();dateMemo.set(k,date);return date;}

export function strictSum(values){return values.length&&values.every(v=>Number.isFinite(v)&&v>=0)?values.reduce((a,b)=>a+b,0):null;}

export function forecastHours(map,cutoff,hours){return Array.from({length:hours},(_,i)=>({end:cutoff+(i+1)*3600,inches:map.get(cutoff+(i+1)*3600)??null}));}

export function groupForecast(rows){const groups=new Map();for(const r of rows){const key=localDate(r.end-1);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r.inches)}return [...groups].map(([date,values])=>({date,hours:values.length,inches:strictSum(values)}));}

export function storms(rows){const result=[];let start=null,last=null,total=0;for(const r of rows){if(r.inches===null){if(start!==null)result.push({start,end:last,inches:total,partial:true});start=null;last=null;total=0;continue}if(r.inches>0){if(start!==null&&r.end-last>7*3600){result.push({start,end:last,inches:total,partial:false});start=null;total=0;}if(start===null)start=r.end-3600;last=r.end;total+=r.inches;}}if(start!==null)result.push({start,end:last,inches:total,partial:rows.at(-1)?.end-last<6*3600});return result;}

export function parseStationDays(text){const days=new Map();for(const line of text.split(/\r?\n/)){if(line.slice(17,21)!=='SNOW'||line.length<29)continue;const year=Number(line.slice(11,15)),month=Number(line.slice(15,17));if(!Number.isInteger(year)||year<1800||month<1||month>12)continue;for(let d=1;d<=new Date(Date.UTC(year,month,0)).getUTCDate();d++){const raw=line.slice(21+(d-1)*8,29+(d-1)*8);if(raw.length!==8||!raw.slice(0,5).trim())continue;const value=Number(raw.slice(0,5));if(!Number.isInteger(value)||value<0||raw[6].trim())continue;const date=year+'-'+String(month).padStart(2,'0')+'-'+String(d).padStart(2,'0');days.set(date,{date,inches:value/25.4,trace:raw[5]==='T'});}}return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date));}

export function summarizeDays(rows,key){const groups=new Map();for(const row of rows){const k=row.date.slice(0,key==='year'?4:7);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(row)}return [...groups].map(([period,data])=>{const y=Number(period.slice(0,4)),m=Number(period.slice(5,7));const expected=key==='year'?(Date.UTC(y+1,0,1)-Date.UTC(y,0,1))/86400000:new Date(Date.UTC(y,m,0)).getUTCDate();const valid=data.filter(d=>Number.isFinite(d.inches)&&d.inches>=0);return {period,expected,available:valid.length,inches:valid.length===expected?strictSum(valid.map(d=>d.inches)):null,partialInches:valid.length?strictSum(valid.map(d=>d.inches)):null};});}
