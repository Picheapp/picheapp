import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('dashboard mobile shortcuts follow the overview, with desktop navigation retained', () => {
  const screens = [
    ['admin', '<Resumen c={c}'],
    ['panel', 'Ver todas las estadísticas'],
    ['vender', '<Kpis'],
    ['sistema', 'Usuarios por rol'],
  ];
  for (const [path, overview] of screens) {
    const page = read(`app/${path}/page.tsx`);
    assert.match(page, /<DTabs[^>]+desktopOnly/);
    const menu = page.indexOf('<PanelShortcuts');
    assert.ok(menu > page.indexOf(overview) && page.indexOf(overview) >= 0, path);
  }
});

test('the shared accordion opens only on request and keeps the native admin analytics link', () => {
  const menu = read('components/PanelShortcuts.tsx');
  assert.match(menu, /<details className=\{styles\.allSections\}>/);
  assert.match(menu, /<a\b[^>]*href="\/admin\/estadisticas"/);
  assert.match(menu, /<summary>\s*<T es="Ver todas las secciones"/);
});

test('employees and agencies keep their gated links below the business summary', () => {
  const page = read('app/acceso/[mode]/page.tsx');
  const menu = read('app/acceso/[mode]/AccessHubTileMenu.tsx');
  assert.match(page, /Negocios con acceso[\s\S]*?<AccessHubTileMenu mode=\{mode\} mobile/);
  assert.match(menu, /href:'\/panel\/checkin'/);
  assert.match(menu, /href:'\/panel\/estadisticas'/);
  assert.match(menu, /<CompactSectionMenu/);
});
