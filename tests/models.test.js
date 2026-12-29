import test from 'node:test';
import assert from 'node:assert/strict';
import {frames,sample,points} from '../assets/model-core.js';
import {onRequestGet} from '../functions/api/models.js';

function hourly(base,n=13) {
  return {
    time:Array.from({length:n},(_,j)=>base+j*3600),
    temperature_2m:Array(n).fill(0),
    snowfall:Array(n).fill(2.54),
    precipitation:Array(n).fill(25.4),
  };
}
test('Six-hour and cumulative amounts exclude hour zero and convert metric units',()=>{
  const h=hourly(0);
  h.snowfall[0]=99;
  assert.deepEqual(frames(h,0),[[6,6,6,32],[12,6,6,32]]);
  h.snowfall[4]=null;
  assert.deepEqual(frames(h,0),[[null,null,6,32],[null,6,6,32]]);
  h.time[9]+=3600;
  assert.equal(frames(h,0)[1][2],null);
});
test('Blend counts real zeros, ignores missing models and never fills an absent source',()=>{
  const data={gfs_global:{beech:[[0],[1]]},gem_global:{beech:[[6]]}};
  assert.deepEqual(sample(data,'beech',0,0,'blend'),{value:3,count:2,values:[0,null,null,6]});
  assert.equal(sample(data,'beech',1,0,'blend').value,1);
  assert.equal(sample(data,'beech',1,0,'gem_global').value,null);
  assert.equal(sample(data,'beech',2,0,'blend').value,null);
});
test('API uses one six-hour window and preserves partial location coverage',async t=>{
  const base=Date.UTC(2026,11,20,12)/1000;
  t.mock.method(Date,'now',()=>1000*(base+3*3600));
  let count=0;
  t.mock.method(globalThis,'fetch',async url=>{
    const q=new URL(url).searchParams;
    assert.equal(q.get('models'),'gfs_global');
    assert.equal(q.get('past_hours'),'3');
    assert.equal(q.get('forecast_hours'),'381');
    if(++count===2) throw Error('offline');
    return Response.json(q.get('latitude').split(',').map(()=>({hourly:hourly(base,384)})));
  });
  const get=k=>onRequestGet({request:new Request('https://skincnow.com/api/models?model='+k)});
  assert.equal((await get('bad')).status,400);
  const body=await (await get('gfs_global')).json();
  assert.equal(body.base,base);
  assert.equal(body.partial,true);
  assert.equal(new Set(points.map(p=>p.id)).size,64);
  assert.equal(Object.keys(body.series).length,48);
  assert.equal(body.series.beech.length,63);
});
