import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPuertoRicoPoint, requestNearbyPosition } from '../lib/nearby-location.ts';

const bayamon = [18.3989, -66.1557];
const florida = [25.7617, -80.1918];
function gps(point, accuracy = 20, age = 0) {
  return { getCurrentPosition(success, _failure, options) {
    assert.equal(options.enableHighAccuracy, true);
    assert.equal(options.maximumAge, 0);
    assert.ok(options.timeout > 0);
    success({ timestamp: Date.now() - age, coords: { latitude: point[0], longitude: point[1], accuracy } });
  }};
}

test('uses fresh precise device coordinates in Bayamón', async () => {
  assert.deepEqual(await requestNearbyPosition(gps(bayamon)), { point: bayamon });
});
test('does not move Pichea to Florida when the device reports coordinates outside PR', async () => {
  assert.equal(isPuertoRicoPoint(...florida), false);
  assert.deepEqual(await requestNearbyPosition(gps(florida)), { error: 'outside' });
});
test('accepts Vieques, Culebra and western Puerto Rico; rejects invalid values', () => {
  for (const point of [[18.1263,-65.4401],[18.303,-65.301],[18.201,-67.139]]) assert.equal(isPuertoRicoPoint(...point), true);
  assert.equal(isPuertoRicoPoint(NaN, -66.13), false);
});
test('does not mistake a poor or stale fix for a nearby position', async () => {
  assert.deepEqual(await requestNearbyPosition(gps(bayamon, 10_000)), { error: 'imprecise' });
  assert.deepEqual(await requestNearbyPosition(gps(bayamon, 20, 600_000)), { error: 'imprecise' });
});
test('reports denied or unavailable location without inventing a location', async () => {
  assert.deepEqual(await requestNearbyPosition({getCurrentPosition(_, fail) { fail({code: 1}); }}), {error:'denied'});
  assert.deepEqual(await requestNearbyPosition(undefined), {error:'unavailable'});
});
test('all nearby entry points use the same guarded device location', () => {
  for (const file of ['app/mapa/MapView.tsx','components/NearYou.tsx','components/NearMeButton.tsx','components/HomeSearch.tsx','components/LocationChip.tsx']) {
    const text = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    assert.match(text, /requestNearbyPosition\(navigator\.geolocation\)/, file);
    assert.doesNotMatch(text, /\.getCurrentPosition\(/, file);
  }
});
