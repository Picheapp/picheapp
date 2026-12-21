import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const view=readFileSync(new URL('../app/mapa/MapView.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../app/mapa/map-catalog.module.css',import.meta.url),'utf8');

test('the GPS marker uses a valid device position, not the nearest business or map center', () => {
  assert.match(view,/const \[devicePoint, setDevicePoint\] = useState/);
  assert.match(view,/L\.circleMarker\(devicePoint,[\s\S]*?interactive: false/);
  assert.match(view,/if \(result\.error\)[\s\S]*?return;[\s\S]*?setDevicePoint\(result\.point\)/);
  assert.match(view,/return \(\) => layer\.remove\(\)/);
});
test('recentering keeps category, opening time and distance filters', () => {
  assert.match(view,/aria-label="Volver a mi ubicación"/);
  const center=view.slice(view.indexOf('  function centerNearby('),view.indexOf('  async function locate('));
  assert.match(center,/setMe\(point\)/);
  assert.match(center,/current\.setView\(point, Math\.max\(current\.getZoom\(\), 12\)\)/);
  assert.doesNotMatch(center,/setCat|setOpenNow|setRadius/);
  assert.match(css,/\.recenter[\s\S]*?min-width:\s*44px[\s\S]*?min-height:\s*44px/);
});
