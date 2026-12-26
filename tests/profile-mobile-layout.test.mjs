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

test('the saved account name comes before the pass, and compact navigation follows the pass', () => {
  assert.match(page, /<DashHero\s+title=\{<>\{se\.name\}<\/>\}/);
  assert.match(page, /PICHEA PASS[\s\S]*?<ProfileShortcuts\b/);
  assert.match(page, /<DTabs base="\/perfil" tab=\{tab\} tabs=\{profileTabs\} desktopOnly(\s+preview=\{\{ key: 'resumen', content: activityPreview \}\})?\s*\/>/);
  assert.match(dash, /groups && !desktopOnly &&/);
});
test('profile shortcuts keep four direct actions and the whole directory closed by default', () => {
  const nav = read('components/PanelShortcuts.tsx');
  assert.match(nav, /\['reservas', 'favoritos', 'recompensas', 'ajustes'\]/);
  assert.match(nav, /<details className=\{styles\.allSections\}>\s*<summary>\s*<T es="Ver todas las secciones" en="View all sections"/);
  assert.match(nav, /dashboardTabGroups\(base, tabs\)/);
  assert.match(nav, /group\.tabs\.map/);
});
test('profile account type and points summary follow the selected language', () => {
  assert.match(page, /subtitle=\{<><T es=\{ROLE_LABEL\[se\.profile\.role\]\} en=\{ROLE_EN\[se\.profile\.role\]\}/);
  assert.match(page, /en=\{\x60Level \$\{lv\.nameEn\}/);
  assert.match(page, /<T es=\{lv\.perk\} en=\{lv\.perkEn\}/);
  assert.match(page, /en="Earn points with confirmed bookings/);
});
