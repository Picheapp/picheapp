import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../lib/admin-operations-metrics.ts';
test('queues sort urgency then age, with unavailable sources last',()=>{
 const q=(key,overdue,oldest,count=2)=>({key,overdue,oldest,count});
 assert.deepEqual(m.sortQueues([q('claims',0,'2026-12-16'),q('reviews',2,'2026-12-19'),q('reports',1,'2026-12-18'),q('events',null,null,null)]).map(x=>x.key),['reports','reviews','claims','events']);
});
test('inventory metrics distinguish present fields, missing points, and owner claim',()=>{
 const d=m.directoryHealth([{id:'a',claimed:true,photo_url:' a ',hours:'9–5',lat:18,lng:-66},{id:'b',claimed:false,photo_url:'',hours:null,week_hours:[],lat:0,lng:0},{id:'c',claimed:false,week_hours:[null,['09:00','17:00'],null,null,null,null,null]}]);
 assert.deepEqual(d,{published:3,claimed:1,missingPhoto:2,missingHours:1,missingPoint:2});
});
test('an exact deadline is overdue; future or missing timestamps stay unknown',()=>{
 const now=Date.parse('2026-12-20T03:07Z');
 assert.equal(m.ageHours('2026-12-19T03:07Z',now),24);
 assert.equal(m.ageHours('2026-12-21T03:07Z',now),null);
 assert.equal(m.ageHours(null,now),null);
});
