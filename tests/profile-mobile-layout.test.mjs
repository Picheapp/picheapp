import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const page = read('app/perfil/page.tsx');
const dash = read('components/Dash.tsx');
const css = read('app/perfil/profile-layout.module.css');

test('the signed-in profile greets the user before navigation and keeps a desktop sidebar', () => {
  assert.match(page, /className=\{styles\.layout\}[\s\S]*?<DashHero\b[\s\S]*?<DTabs\b[\s\S]*?className=\{styles\.content\}/);
  assert.match(css, /\.layout > :global\(\.dtabs\.side\)[^{]*\{[^}]*grid-column: 1;[^}]*grid-row: 1 \/ span 2/);
});

test('profile groups are collapsed on overview and open the current group on other tabs', () => {
  assert.match(page, /<DTabs\s+base="\/perfil"\s+tab=\{tab\}\s+collapseMobile/);
  assert.match(dash, /open=\{!collapseMobile \|\| \(tab !== 'resumen' && group\.tabs\.some\(t => t\.key === tab\)\)\}/);
});

test('profile greeting, account type and points summary follow the selected language', () => {
  assert.match(page, /title=\{<T es=\{\x60Hola, \$\{se\.name\}\x60\} en=\{\x60Hi, \$\{se\.name\}\x60\}/);
  assert.match(page, /subtitle=\{<><T es=\{ROLE_LABEL\[se\.profile\.role\]\} en=\{ROLE_EN\[se\.profile\.role\]\}/);
  assert.match(page, /en=\{\x60Level \$\{lv\.nameEn\}/);
  assert.match(page, /<T es=\{lv\.perk\} en=\{lv\.perkEn\}/);
  assert.match(page, /en="Earn points with confirmed bookings/);
});
