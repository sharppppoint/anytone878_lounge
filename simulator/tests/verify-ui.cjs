const assert=require('node:assert/strict');
require('../scope.js');require('../snake.js');
let mock=new Proxy({}, {get:(o,k)=>o[k]||(()=>{})});
for(let [f,lo,hi] of [[145.5,131,178],[223.1,200,286],[438.5,393,572]]){
let v=makeScope(f);assert(Math.abs(v.freq-f)<(hi-lo)/160);assert.equal(v.speed,2);v.draw(mock,50);v.key('up',100);assert.equal(v.speed,4);
for(let i=0;i<80;i++)v.key('cw',i*17+200);
v.draw(mock,1720);assert(v.freq<=hi&&v.freq>=hi-(hi-lo)/160);
v.key('p2',1730);v.key('p2',1830);assert(v.finest);assert.equal(v.level,2);let res=v.key('p2',1860);assert(res.exit&&res.tune<=hi&&res.tune>=lo);assert(Math.abs(res.tune*80-Math.round(res.tune*80))<1e-5);
v=makeScope(f);v.key('p2',1);v.key('p1',2);assert.equal(v.level,0);assert(v.key('p1',3).exit)
}
let g=makeSnake();g.key('up',1);g.draw(mock,500);assert.equal(g.direction,0);g.key('cw',510);g.draw(mock,1000);assert.equal(g.direction,1);for(let i=2;i<18;i++)g.draw(mock,i*1000);assert(g.over);g.draw(mock,50000);assert(g.expired);g.key('menu',51000);assert(!g.over&&!g.expired);assert.equal(g.snake.length,3);
console.log('PASS bands, cursor, zoom, 12.5 kHz rounding, waterfall speed and snake turns, expiry and restart');
