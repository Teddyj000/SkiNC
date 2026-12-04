import test from 'node:test';
import assert from 'node:assert/strict';
import {seasonWindow,hourlySnow,sumSnowHours,accumulatePast,loadSnowTotalsData} from '../assets/snow-totals.js';
const H=3600,D=86400;
test('Eastern season boundaries and summer cap',()=>{
 const w=seasonWindow(new Date('2026-12-04T12:47:00Z'));
 assert.equal(w.start,Date.parse('2026-10-01T04:00:00Z')/1000);assert.equal(w.label,'2026–27');
 assert.equal(seasonWindow(new Date('2026-10-01T03:59:00Z')).label,'2025–26');
 assert.equal(seasonWindow(new Date('2027-07-01T12:00:00Z')).through,Date.parse('2027-05-01T04:00:00Z')/1000);
});
test('rolling 24/72/168 hours exclude future; missing hours are not zero',()=>{
 const end=Date.parse('2026-11-01T12:00:00Z')/1000;
 const map=new Map(Array.from({length:170},(_,i)=>[end+(i-168)*H,1]));
 for(const n of [24,72,168])assert.equal(sumSnowHours(map,end-n*H,end),n);
 map.delete(end-H);assert.equal(sumSnowHours(map,end-24*H,end),null);
});
test('snow units, valid zero, missing values',()=>{
 const m=hourlySnow({hourly_units:{snowfall:'cm'},hourly:{time:[H,2*H,3*H],snowfall:[2.54,0,null]}});
 assert.equal(m.get(H),1);assert.equal(sumSnowHours(m,H,2*H),0);assert.equal(sumSnowHours(m,H,3*H),null);
});
test('archive overlap counted once',()=>{
 const w={start:0,through:4*H,asOf:4*H},recent=new Map([[2*H,7],[3*H,2],[4*H,3]]),archive=new Map([[H,1],[2*H,99]]);
 assert.equal(accumulatePast(recent,archive,w,2*H).season,13);
 recent.delete(3*H);assert.equal(accumulatePast(recent,archive,w,2*H).season,null);
});
test('archive failure leaves recent totals intact',async()=>{
 const now=new Date('2026-12-04T12:47:00Z'),w=seasonWindow(now),start=Math.floor(w.asOf/D)*D-14*D;
 const time=Array.from({length:15*24},(_,i)=>start+i*H);
 const mock=async url=>url.includes('archive-api')?{ok:false,status:503}:{ok:true,json:async()=>({hourly_units:{snowfall:'cm'},hourly:{time,snowfall:time.map(()=>2.54)}})};
 const d=await loadSnowTotalsData([{id:'sugar',lat:36,lon:-81,elevation:1600}],now,mock);
 assert.deepEqual(d.items[0],{id:'sugar',last24:24,last3:72,last7:168,season:null});
});
