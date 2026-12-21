import test from 'node:test';
import assert from 'node:assert/strict';
import { createFloor, addPiece, movePiece, resizePiece, restoreFloor, changeZone, addZone, floorSeats, floorStorageKey } from '../lib/floor-plan.ts';

test('separa los borradores por cuenta y ficha sin depender de delimitadores en IDs', () => {
  assert.notEqual(floorStorageKey('a:b', 'c'), floorStorageKey('a', 'b:c'));
  assert.notEqual(floorStorageKey('a', 'uno'), floorStorageKey('a', 'dos'));
  assert.notEqual(floorStorageKey('a','uno'), floorStorageKey('b','uno'));
});

test('toma las mesas existentes y conserva posiciones, forma, zona y capacidad como punto de partida', () => {
  const f=createFloor([{ id:'mesa',label:'Mesa patio', zone:'Patio',seats:6, x:2,y:8,shape:'rect' }]);
  assert.ok(f.zones.includes('Patio'));
  assert.deepEqual(f.pieces[0],{ id:'mesa',label:'Mesa patio', zone:'Patio',seats:6, x:2,y:8,kind:'rect' });
});

test('mueve a una casilla libre y deja el plano intacto ante choque o borde', () => {
  let f=createFloor([]);
  f=addPiece(f,'round','Salón','1');
  f=addPiece(f,'square','Salón','2');
  assert.equal(movePiece(f,'1',2,1),f);
  assert.equal(movePiece(f,'1',-1,1),f);
  assert.equal(movePiece(f,'1',1,1),f);
  assert.equal(movePiece(f,'1',8,8).pieces[0].x,8);
  f=changeZone(f,'1','Terraza');
  assert.equal(f.pieces[0].zone,'Terraza');
  assert.equal(f.pieces[1].zone,'Salón');
});

test('la barra no suma asientos y las sillas individuales suman un asiento', () => {
  let f=createFloor([]);
  for (const [i, k] of ['bar','stool','chair','booth','round','square','rect'].entries()) f=addPiece(f,k,'Barra',String(i));
  f=resizePiece(f,'4',8);
  assert.deepEqual(f.pieces.map(p=>p.seats),[0,1,1,4,8,4,6]);
  assert.equal(floorSeats(f.pieces),24);
  assert.equal(resizePiece(f,'0',8),f);
  assert.equal(resizePiece(f,'4',21),f);
});

test('restaura el borrador, ignora estados irreconocibles y evita zonas duplicadas', () => {
  let f=createFloor([]);
  f=addZone(f,'  Jardín  ');
  assert.equal(addZone(f,'jardín'),f);
  f=addPiece(f,'round','Jardín','prueba');
  const data=structuredClone(f);
  data.pieces.push({...f.pieces[0],id:'duplicada'});
  data.pieces.push({...f.pieces[0],id:'invalida',kind:'other',x:2,y:2});
  assert.deepEqual(restoreFloor(JSON.stringify(data)),f);
  assert.equal(restoreFloor('invalid'),null);
});
