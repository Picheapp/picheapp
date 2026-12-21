import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('the Overview is the only panel replaced, with role guard and existing navigation intact', () => {
  const page = read('app/admin/page.tsx');
  assert.match(page, /await requireAdmin\(\)/);
  assert.match(page, /tab === 'resumen' && <AdminOverview/);
  assert.match(page, /tab === 'resumen' && <PanelShortcuts/);
  assert.doesNotMatch(page, /<AdminMobilePulse|<AdminMobileQueue|<Resumen|className="addbar"/);
});

test('metrics use verified statuses, Puerto Rico visits, and distinguish errors from zeros', () => {
  const source = read('app/admin/AdminOverview.tsx');
  assert.match(source, /from\('listings'\)[\s\S]*?eq\('status', 'approved'\)/);
  assert.match(source, /photo_url\.is\.null,photo_url\.eq/);
  assert.match(source, /from\('pichea_events'\)[\s\S]*?eq\('kind', 'visit'\)\.gte\('created_at', puertoRicoMidnight\(now\)\)/);
  assert.match(source, /from\('bookings'\)[\s\S]*?eq\('status', 'confirmed'\)/);
  assert.match(source, /value == null \? '—' : number\.format\(value\)/);
  assert.doesNotMatch(source, /revenue|usuarios en vivo/);
});

test('queue links and the no-data state precede shortcuts; reports use document navigation', () => {
  const source = read('app/admin/AdminOverview.tsx');
  assert.match(source, /queue-heading[\s\S]*?entries\.map[\s\S]*?shortcuts-heading/);
  assert.match(source, /queueComplete[\s\S]*?No se pudieron consultar todas las colas/);
  assert.match(source, /<a[^>]+href="\/admin\/estadisticas"/);
  for (const url of ['/admin/buscador', '/admin/importer', '/admin/revisar-fichas', '/admin/estadisticas/operaciones', '/admin/estadisticas/directorio']) {
    assert.ok(source.includes(url), url);
  }
});
