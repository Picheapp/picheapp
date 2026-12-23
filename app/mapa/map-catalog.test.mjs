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

test('clicking a cluster zooms to the first level that separates pins, without moving them', async () => {
  const { clusterExpansionZoom } = await import('./map-catalog.ts');
  const nearby = pins.slice(0,2);
  const next = clusterExpansionZoom(nearby,9);
  assert.ok(next > 9 && next <= 15);
  assert.equal(clusterPins(nearby,next-1).length,1);
  assert.equal(clusterPins(nearby,next).length,2);
  assert.equal(clusterExpansionZoom([pins[0],{...pins[0],id:'other'}],9),null);
  assert.equal(clusterExpansionZoom([pins[0]],9),null);
});

test('preview covers use only local paths or credential-free HTTPS photos', async()=>{
  const { mapPreviewPhoto } = await import('./map-catalog.ts');
  assert.equal(mapPreviewPhoto('https://example.test/cover.jpg'),'https://example.test/cover.jpg');
  assert.equal(mapPreviewPhoto('/cartelera-photos/sanse.jpg'),'/cartelera-photos/sanse.jpg');
  for(const unsafe of ['//example.test/img','https://u:p@example.test/img','javascript:alert(1)','http://example.test/img','/\\example.test/img','/foo\n/bar',null]) assert.equal(mapPreviewPhoto(unsafe),null);
});
