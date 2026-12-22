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

test('only the admin opts into mobile menus, reusing role gates and grouped tab links', () => {
  const dash = read('components/Dash.tsx');
  const page = read('app/admin/page.tsx');
  const css = read('components/dash.css');
  assert.match(page, /<DashHero[^>]*compactMobile/);
  assert.match(page, /<DTabs\s+base="\/admin"\s+tab=\{tab\}\s+compactMobile/);
  assert.match(dash, /const allowed = items\.filter\(\(i\) => i\.show\);/);
  assert.match(dash, /<details[^>]*admin-mobile-role/);
  assert.match(dash, /<details[^>]*admin-mobile-nav/);
  assert.match(dash, /renderGroups\(\)/);
  assert.match(css, /\.admin-tools \.addbar\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\) auto;/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*?html:not\(\.app-mode\) \.admin-mobile-only\s*\{\s*display:\s*none/);
});
