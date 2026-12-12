import test from 'node:test';
import assert from 'node:assert/strict';
import {clusterSnowPoints} from '../assets/snow-map.js';
const point=(id,x,y,value,selected=false)=>({id,x,y,value,selected});
test('nearby dry locations use one group instead of stacked labels',()=>{const g=clusterSnowPoints([point('a',0,0,0),point('b',20,10,0),point('c',150,0,0)]);assert.equal(g.length,2);assert.equal(g[0].members.length,2);assert.equal(g[0].max,0);});
test('snowy group is anchored at the actual highest point, never averaged',()=>{const g=clusterSnowPoints([point('a',0,0,0),point('b',15,20,5),point('c',30,30,2,true)])[0];assert.equal(g.anchor.id,'b');assert.equal(g.max,5);assert.equal(g.positive,2);assert.equal(g.selected,true);});
test('missing data is distinct from dry data',()=>{const g=clusterSnowPoints([point('a',0,0,null),point('b',10,10,null)])[0];assert.equal(g.max,null);assert.equal(g.known,0);const mixed=clusterSnowPoints([point('a',0,0,null),point('b',10,10,0)])[0];assert.equal(mixed.max,0);assert.equal(mixed.known,1);});
test('zooming in separates locations and anchors never collide',()=>{const p=[point('a',0,0,2),point('b',50,0,1),point('c',90,0,0),point('d',95,80,0)];const g=clusterSnowPoints(p);for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)assert.ok(Math.hypot(g[i].anchor.x-g[j].anchor.x,g[i].anchor.y-g[j].anchor.y)>=78);assert.ok(clusterSnowPoints(p.map(x=>({...x,x:x.x*2,y:x.y*2}))).length>g.length);});
