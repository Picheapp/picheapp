import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingMix, independentBars } from '../lib/admin/outcomes-viz.ts';
test('a donut only represents a complete partition of confirmed reservations',()=>{
 const d=bookingMix({confirmed:8,freeConfirmed:2,pricedConfirmed:4,unpricedConfirmed:2});
 assert.deepEqual(d.parts.map(({count,pct})=>[count,pct]),[[2,25],[4,50],[2,25]]);
 assert.equal(bookingMix({confirmed:8,freeConfirmed:2,pricedConfirmed:4,unpricedConfirmed:0}).kind,'unavailable');
 assert.equal(bookingMix({confirmed:8,freeConfirmed:2,pricedConfirmed:4,unpricedConfirmed:null}).kind,'unavailable');
 assert.equal(bookingMix({confirmed:0,freeConfirmed:0,pricedConfirmed:0,unpricedConfirmed:0}).kind,'empty');
});
test('bar scaling uses the largest count and keeps zero distinct from unknown',()=>{
 assert.deepEqual(independentBars([0,null,5,20]).map(x=>x.width),[0,null,25,100]);
 assert.deepEqual(independentBars([0,null]).map(x=>x.width),[0,null]);
});
