import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
test('admin statistics opens as a full document rather than waiting on client routing', () => {
  const dash = read('components/Dash.tsx');
  assert.match(dash, /base === '\/admin' && t\.key === 'estadisticas'[\s\S]{0,160}<a key=\{t\.key\} href="\/admin\/estadisticas"/);
  assert.match(dash, /return <Link key=\{t\.key\} href=\{t\.href \|\|/);
  assert.match(read('app/admin/AdminMobilePulse.tsx'), /<a href="\/admin\/estadisticas">Ver estadísticas/);
});
test('legacy admin statistics link resolves to the guarded canonical route', () => {
  assert.match(read('app/admin/page.tsx'), /await requireAdmin\(\);\s*if \(tab === 'estadisticas'\) redirect\('\/admin\/estadisticas'\)/);
  assert.match(read('app/admin/estadisticas/page.tsx'), /await requireAdmin\('\/admin\/estadisticas'\)/);
});
