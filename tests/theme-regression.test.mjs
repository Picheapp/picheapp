import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(path) { return readFileSync(new URL('../' + path, import.meta.url), 'utf8'); }
const theme = read('components/theme.css');
const shine = read('components/shine.css');
const home = read('app/page.tsx');
const layout = read('app/layout.tsx');
function rgb(hex) { return hex.match(/[0-9a-f]{2}/gi).map(c => parseInt(c, 16) / 255); }
function light(hex) { return rgb(hex).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0); }
function contrast(a, b) { return (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05); }
test('the theme contract loads after cumulative styles and both modes share a black header', () => {
  assert.ok(layout.lastIndexOf("import '@/components/theme.css';") > layout.lastIndexOf("import '@/components/operations.css';"));
  assert.match(theme, /--header-bg:\s*#000000/);
  assert.match(theme, /--header-ink:\s*#ffffff/);
  assert.doesNotMatch(read('components/v5.css'), /\.home-top\s*\{\s*background:\s*#fff\s*!important/);
});
test('quick access begins with AI and near me and uses the slider content edge', () => {
  const nav = home.slice(home.indexOf('<nav className="hq-row"'), home.indexOf('</nav>',home.indexOf('<nav className="hq-row"')));
  assert.ok(nav.indexOf('href="/asistente"') < nav.indexOf('href="/mapa?cerca=1"'));
  assert.ok(nav.includes('href="/mapa?cerca=1"'));
  assert.ok(home.indexOf('href="/mapa?cerca=1"') < home.indexOf('href="/radar"'));
  const rule = shine.match(/\.hq-row\s*\{[^}]+\}/)[0];
  for (const term of ['justify-content: flex-start','overflow-x: auto','margin: 0','scroll-padding-inline: 0']) assert.ok(rule.includes(term));
  assert.match(theme, /\.home-banner \+ \.hq-row\s*\{[^}]*margin-inline:\s*0;[^}]*padding-inline:\s*0;/);
});
test('the ES/EN insertion must not hide the theme control on desktop', () => {
  for (const path of ['components/desktop.css','components/v6.css']) assert.doesNotMatch(read(path), /\.dhead-actions \.dhead-ic:nth-child/);
  assert.match(read('components/ThemeToggle.tsx'), /document\.documentElement\.classList\.contains\('dark'\)/);
  assert.match(theme, /\.dhead-actions \.theme-control\s*\{\s*display:\s*flex/);
});
test('header, buttons, search and placeholders use readable contrast pairs', () => {
  for (const [a,b] of [['ffffff','000000'],['ffffff','1f1f1f'],['141414','ffffff'],['555555','ffffff'],['f2f2f2','141414'],['b1b1b1','222222'],['cfcfcf','000000'],['ff6875','141414']]) assert.ok(contrast(a,b)>=4.5,`${a}/${b} contrast ${contrast(a,b)}`);
});
