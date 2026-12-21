import test from 'node:test';
import assert from 'node:assert/strict';
import { restaurantGuideItems, weekendLabel, guidePaths } from '../lib/editorial-guides.ts';
import { homeWeekend, weekendEventRows } from '../lib/home-weekend.ts';

test('guide URLs stay stable and distinct', () => {
  assert.equal(new Set(Object.values(guidePaths)).size, Object.values(guidePaths).length);
  assert.ok(Object.values(guidePaths).every(p => p.startsWith('/guias/')));
});

test('weekend label uses local Puerto Rico days including Sunday, not Monday', () => {
  const now = new Date('2027-01-18T01:00:00Z');
  const window = homeWeekend(now);
  assert.match(weekendLabel(window.friday,window.end), /15.*17/);
  assert.doesNotMatch(weekendLabel(window.friday,window.end), /18/);
  const a = {id:'ok',title:'A',venue:null,town:null,starts_at:'2027-01-18T03:59:00Z'};
  const b = {...a,id:'next',starts_at:'2027-01-18T04:00:00Z'};
  assert.deepEqual(weekendEventRows([a,b],[],now).map(x=>x.event.id), ['ok']);
});

test('San Juan guide keeps only relevant records and gives no paid placement preference', () => {
  const rows = [
    { id:'a',name:'Alfa',town:'San Juan',category:'restaurantes',featured:true },
    { id:'b',name:'Beta',town:'San Juan',category:'restaurantes',verified:true,photo_url:'https://example.com/p.jpg' },
    { id:'c',name:'Otro',town:'Bayamón',category:'restaurantes' },
    { id:'d',name:'No aplica',town:'San Juan',category:'tiendas' },
    { id:'e',name:'Privado',town:'San Juan',category:'restaurantes',verified:true,status:'pending' },
    { id:'f',name:'Santurce',town:'Santurce',category:'restaurantes',photo_url:'https://example.com/p.jpg' },
  ];
  assert.deepEqual(restaurantGuideItems(rows).map(x=>x.id), ['b','f','a']);
  assert.deepEqual(restaurantGuideItems(rows,1).map(x=>x.id), ['b']);
});
