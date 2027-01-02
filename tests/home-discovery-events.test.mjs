import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homeWeekend,homeTodayWindow,pickEditorialEventsInWindow,weekendEventRows } from '../lib/home-weekend.ts';
import { pickHomePlans } from '../lib/home-today.ts';

const now = new Date('2026-12-18T13:21:00-04:00');
const mk = (slug,startsAt,endsAt) => ({slug,title:slug,startsAt,endsAt,venue:'Venue',town:'Caguas',date:'Published dates',source:'Ticketera'});
const ongoing=mk('NaviTown','2026-12-17T00:00:00-04:00','2027-01-07T00:00:00-04:00');
const weekend=mk('Saturday event','2026-12-19T20:00:00-04:00','2026-12-20T00:00:00-04:00');
const ended=mk('Ended','2026-12-17T00:00:00-04:00','2026-12-18T12:00:00-04:00');
const boundary=mk('Monday','2026-12-21T00:00:00-04:00','2026-12-22T00:00:00-04:00');

test('Friday to Sunday bounds use Puerto Rico time',()=>{
  assert.equal(homeWeekend(now).start,'2026-12-18T17:21:00.000Z');
  assert.equal(homeWeekend(now).end,'2026-12-21T04:00:00.000Z');
  assert.equal(homeWeekend(new Date('2026-12-16T12:00:00-04:00')).start,'2026-12-18T04:00:00.000Z');
});
test('multi-day editorial events in progress show today and this weekend, not expired or Monday events',()=>{
  assert.deepEqual(pickEditorialEventsInWindow([ongoing,weekend,ended,boundary],homeTodayWindow(now)).map(x=>x.slug),['NaviTown']);
  assert.deepEqual(pickEditorialEventsInWindow([ongoing,weekend,ended,boundary],homeWeekend(now)).map(x=>x.slug),['NaviTown','Saturday event']);
});
test('both native and editorial events feed the same weekend rows',()=>{
  const native={id:'native',title:'Native',starts_at:'2026-12-18T20:00:00-04:00',venue:null,town:'San Juan'};
  const rows=weekendEventRows([native],[weekend,ongoing,ended,boundary],now);
  assert.deepEqual(rows.map(x=>x.kind==='native'?x.event.id:x.event.slug),['NaviTown','native','Saturday event']);
});
test('a dated outing wins over an undated nightlife listing, and unknown prices are not free',()=>{
  const actual={id:'external',name:'NaviTown',town:'Caguas',kind:'out',href:'/cartelera/navitown',day:'2026-12-18'};
  const listing={id:'listing',name:'Nightlife',town:'Bayamón',kind:'out',href:'/negocio/listing'};
  const results=pickHomePlans([listing,actual],'Bayamón','2026-12-18');
  assert.deepEqual(results.map(x=>x.id),['external']);
});
test('home puts today and the weekend before the directory tabs, uses both event sources, and omits unavailable slots',()=>{
  const home=fs.readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
  assert.ok(home.indexOf('<HomeToday plans={plans} day={day} />')<home.indexOf('<HomeWeekend events={events} editorial={editorialEvents}/>'));
  assert.ok(home.indexOf('<HomeWeekend events={events} editorial={editorialEvents}/>')<home.indexOf('{tabs.map(renderListingRow)}'));
  assert.match(home,/pickEditorialEventsInWindow\(editorialEvents,homeTodayWindow\(now\)\)/);
  const today=fs.readFileSync(new URL('../components/HomeToday.tsx',import.meta.url),'utf8');
  assert.ok(!today.includes('No hay eventos gratis confirmados'));
  assert.match(today,/cards\.map\(card=>/);
  const offers=fs.readFileSync(new URL('../components/HomeNearbyOffers.tsx',import.meta.url),'utf8');
  assert.match(offers,/if\(!cards\.length\) return null/);
  const full=fs.readFileSync(new URL('../app/fin-de-semana/page.tsx',import.meta.url),'utf8');
  assert.match(full,/<HomeWeekend events=\{events\} editorial=\{editorialEvents\} full/);
});
