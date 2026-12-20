import assert from 'node:assert/strict';
import test from 'node:test';
import { clusterPins, isPinInArea, mapDistanceText } from './map-catalog.ts';

const pins = [
  { id: 'one', lat: 18.2, lng: -66.2 },
  { id: 'two', lat: 18.201, lng: -66.201 },
  { id: 'three', lat: 18.1, lng: -66.5 },
];
test('clusters nearby points at island zoom without mutating exact positions', () => {
  const groups = clusterPins(pins, 9);
  assert.deepEqual(groups.map(g=>g.map(p=>p.id)), [['one','two'],['three']]);
  assert.equal(pins[0].lat,18.2);
});
test('keeps coincident points selectable at street zoom', () => {
  assert.deepEqual(clusterPins([pins[0],{...pins[0],id:'other'},pins[1]], 17).map(g=>g.length),[2,1]);
});
test('viewport snapshots and map distances never label approximations as exact', () => {
  assert.equal(isPinInArea(pins[0], {south:18.1,west:-66.3,north:18.3,east:-66.1}),true);
  assert.equal(isPinInArea(pins[2], {south:18.1,west:-66.3,north:18.3,east:-66.1}),false);
  assert.equal(mapDistanceText(0.212,true),null);
  assert.equal(mapDistanceText(0.212,false),'212 m');
});
