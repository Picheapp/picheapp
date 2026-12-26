import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../components/v5.css', import.meta.url), 'utf8');
const home = readFileSync(new URL('../components/HomeShortcuts.tsx', import.meta.url), 'utf8');
const homeCss = readFileSync(new URL('../components/home-shortcuts.css', import.meta.url), 'utf8');
const rules = (sel) => css.split(sel+' {')[1]?.split('}')[0] || '';

test('map category icons stay circular with inset rings, stable size, and horizontal scrolling', () => {
  assert.match(rules('.map-cat > span'), /border-radius:\s*50%/);
  assert.match(rules('.map-cat.on > span'), /inset/);
  assert.match(rules('html.dark .map-cat.on > span'), /inset/);
  assert.doesNotMatch(rules('.map-cat.on > span'), /scale/);
  assert.match(rules('.map-cat:focus-visible > span'), /outline-offset:\s*-\d+px/);
  assert.match(rules('.map-cats'), /overflow-x:\s*auto/);
});
test('all 12 featured shortcuts keep their links and use one flat glyph with no extrusion', () => {
  const groups=home.split('const groups = [')[1].split('] satisfies')[0];
  assert.equal([...groups.matchAll(/href:/g)].length,12);
  for (const url of ['/mapa','/radar','/eventos','/explorar/playas','/trip','/explorar/restaurantes','/explorar/alquileres','/perfil/calendario','/market','/clasificados','/ofertas','/tareas']) assert.ok(groups.includes("href: '"+url+"'"));
  const icon=home.split('function ShortcutIcon(')[1].split('const moreFeatures')[0];
  assert.match(icon, /pichea-icon-2d/);
  assert.doesNotMatch(icon, /linearGradient|pichea-icon-depth|icon-shadow|<ellipse/);
  assert.match(homeCss, /html.dark \.pichea-icon-fill/);
  assert.match(home, /<ShortcutDisclosure>/);
});
