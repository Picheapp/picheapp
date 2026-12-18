import assert from 'node:assert/strict';
import test from 'node:test';
import { sortUpcomingEvents, sourceAction } from '../app/cartelera/editorial-list.ts';
test('orders by start, keeps active external events and marks native distinctly',()=>{
  const when=Date.parse('2026-12-18T12:00Z');
  const dates=[{slug:'ended',startsAt:'2026-12-15T00:00:00-04:00',endsAt:'2026-12-17T00:00:00-04:00'},{slug:'active',startsAt:'2026-12-17T00:00:00-04:00',endsAt:'2026-12-22T00:00:00-04:00'},{slug:'next',startsAt:'2026-12-20T00:00:00-04:00',endsAt:'2026-12-22T00:00:00-04:00'}];
  const rows=sortUpcomingEvents([{id:'native',starts_at:'2026-12-18T15:00:00-04:00'}],dates,when);
  assert.deepEqual(rows.map(x=>x.kind==='native'?x.event.id:x.event.slug),['active','native','next']);
});
test('ticket links resolve to official event pages and guide visitors without checkout',()=>{
  const official={source:'Ticketera',url:'https://www.ticketera.com/events/detail/navitown'};
  assert.equal(sourceAction(official).label,'Comprar en Ticketera');
  assert.equal(sourceAction(official).href,official.url);
  assert.equal(sourceAction({source:'Discover Puerto Rico',url:'https://www.discoverpuertorico.com/es/event/carnaval-de-ponce/731'}).label,'Ver información oficial');
});
