import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { ADMIN_CSV_LINK, ADMIN_TOOL_LINKS } from '../app/admin/admin-tool-links.ts';
import { dashboardTabGroups } from '../components/dashboard-tab-groups.ts';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('admin import and publication tools have distinct valid routes grouped directly under the overview', () => {
  const expected = ['/admin/importer','/admin/noticias','/admin/social-ai'];
  assert.deepEqual(ADMIN_TOOL_LINKS.map(link => link.href), expected);
  assert.equal(ADMIN_CSV_LINK.href,'/admin?tab=importar');
  const grouped = dashboardTabGroups('/admin', [{key:'resumen',label:'Resumen'}, ...ADMIN_TOOL_LINKS, ADMIN_CSV_LINK]);
  assert.deepEqual(grouped[1].tabs.map(link => link.href), expected);
  assert.equal(grouped[1].label,'Importación y noticias');
  for (const path of expected) assert.match(read('app' + path + '/page.tsx'), /requireAdmin\(/);
});

test('main desktop and mobile menus share tools with the other admin sections', () => {
  const page = read('app/admin/page.tsx');
  assert.match(page, /\.\.\.ADMIN_TOOL_LINKS/);
  assert.match(page, /<DTabs[\s\S]*?tabs=\{dashboardTabs\}/);
  assert.match(page, /<PanelShortcuts[^>]*?tabs=\{dashboardTabs\}/);
  assert.match(read('app/admin/estadisticas/tabs.ts'), /ADMIN_V3_TABS = \[\.\.\.sections, \.\.\.ADMIN_TOOL_LINKS, ADMIN_CSV_LINK\]/);
  assert.match(read('app/admin/importer/page.tsx'), /requireAdmin\(tab === 'actualizar' \? '\/admin\/importer\?tab=actualizar' : '\/admin\/importer'\)/);
});
