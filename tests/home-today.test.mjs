import test from 'node:test';
import assert from 'node:assert/strict';
import { pickHomePlans } from '../lib/home-today.ts';
const opt = (id, name, town, kind, date) => ({id, name, town, kind, href:'/x/'+id, day:date});
test('prioritizes chosen town and avoids duplicate events',()=>{
  const cards = pickHomePlans([opt('b','Comer Ponce','Ponce','eat'), opt('a','Comer SJ','San Juan','eat'), opt('f','Actividad','San Juan','free','2026-12-18'), opt('f','Actividad','San Juan','out','2026-12-18'),opt('g','Salir de noche','San Juan','out')],'san juan','2026-12-18');
  assert.deepEqual(cards.map(x=>x.id),['a','g','f']);
});
test('drops events on other days and never invents a free result',()=>{
  assert.equal(pickHomePlans([opt('f','Actividad mañana','Ponce','free','2026-12-19')],null,'2026-12-18').length,0);
});
