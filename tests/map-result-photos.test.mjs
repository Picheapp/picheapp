import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as map from '../app/mapa/map-catalog.ts';
const source = name => readFileSync(new URL('../app/mapa/' + name, import.meta.url), 'utf8');

test('prefers the business cover, falls back to a real gallery photo, and leaves missing photos empty', () => {
  const cover = 'https://example.com/cover.jpg';
  assert.equal(map.mapListingPhoto(cover, ['/real-gallery.jpg']), cover);
  assert.equal(map.mapListingPhoto('javascript:alert(1)', [null, '//example.com/no', '/real-gallery.jpg']), '/real-gallery.jpg');
  assert.equal(map.mapListingPhoto(null, ['http://example.com/no.jpg']), null);
  assert.equal(map.mapListingPhoto(null, 'not a gallery'), null);
});

test('the list and pin preview share the lazy photo and category-icon fallback', () => {
  const view = source('MapView.tsx');
  assert.match(view, /shown\.map[\s\S]*?<MapCardMedia pin=\{p\} variant="result"/);
  assert.match(view, /function PreviewCard[\s\S]*?<MapCardMedia pin=\{p\} variant="preview"/);
  assert.match(view, /function MapCardMedia[\s\S]*?loading="lazy"[\s\S]*?onError=[\s\S]*?<CatIcon/);
  assert.match(source('map-data.ts'), /mapListingPhoto\(l\.photo_url,\s*l\.gallery\)/);
  assert.match(source('map-catalog.module.css'), /\.resultMedia[\s\S]*?object-fit:\s*cover/);
});
