import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('admin mobile overview surfaces every nonzero queue, including reports, before tools', async () => {
  const { adminReviewQueue } = await import('../app/admin/review-queue.ts');
  const counts = { reports: 1, listings: 2, claims: 0, classifieds: 0, events: 3, reviews: 0 };
  const entries = adminReviewQueue(counts);
  assert.deepEqual(entries.map(({ href, count }) => [href, count]), [
    ['/admin?tab=reportes', 1],
    ['/admin?tab=negocios&status=pending', 2],
    ['/admin?tab=eventos', 3],
  ]);
  assert.equal(entries.reduce((n, entry) => n + entry.count, 0), 6);
  assert.deepEqual(adminReviewQueue(Object.fromEntries(Object.keys(counts).map((key) => [key, 0]))), []);
  const page = read('app/admin/page.tsx');
  assert.match(page, /<AdminMobileQueue[\s\S]*?className="section admin-tools"/);
});

test('admin continues to reuse existing role gates and pending counts', () => {
  const dash = read('components/Dash.tsx');
  const page = read('app/admin/page.tsx');
  const css = read('components/dash.css');
  assert.match(page, /<DashHero[^>]*compactMobile/);
  assert.match(page, /<DTabs\s+base="\/admin"\s+tab=\{tab\}/);
  assert.match(dash, /const allowed = items\.filter\(\(i\) => i\.show\);/);
  assert.match(dash, /isAdmin/);
  assert.match(dash, /renderGroups\(\)/);
  assert.match(css, /\.admin-tools \.addbar\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\) auto;/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?html:not\(\.app-mode\) \.admin-mobile-only\s*\{\s*display:\s*none/);
});

test('mobile dashboards and employee hub show grouped button grids rather than a slider', () => {
 const dash = read('components/Dash.tsx');
 const css = read('components/dash.css');
 const hub = read('app/acceso/[mode]/page.tsx');
 const employee = read('app/acceso/[mode]/AccessHubTileMenu.tsx');
 assert.match(dash,/<nav[^>]*dashboard-mobile-menu/);
 assert.match(dash,/<nav[^>]*dashboard-mobile-panels/);
 assert.doesNotMatch(dash,/<details[^>]*admin-mobile-(nav|role)/);
 assert.match(css,/\.dashboard-mobile-menu \.dt-group-items\s*\{[^}]*display:\s*grid/);
 assert.match(hub,/businesses\.length>0[\s\S]*<AccessHubTileMenu/);
 assert.match(employee,/es:'Turno'/);
 assert.doesNotMatch(dash,/<details[^>]*dashboard-mobile-section[^>]*\sopen(?=[\s=>])/);
 assert.match(dash,/dashboard-mobile-preview[\s\S]*links\(previewTabs, true\)[\s\S]*<details/);
 assert.match(dash,/\.filter\(t => !previewKeys\.has\(t\.key\)\)/);
 assert.doesNotMatch(employee,/<details[^>]*access-hub-shortcut-group[^>]*\sopen(?=[\s=>])/);
 assert.match(employee,/access-hub-preview[\s\S]*tiles\(preview\)[\s\S]*<details/);
 assert.match(employee,/\.filter\(link => !previewHrefs\.has\(link\.href\)\)/);
});
