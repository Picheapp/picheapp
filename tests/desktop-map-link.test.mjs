import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
function source(name) { return readFileSync(new URL('../components/'+name,import.meta.url),'utf8'); }
test('desktop Map is a single direct, bilingual top-menu link with current-page state',()=>{
  const jsx=source('DeskHeader.tsx');
  assert.equal((jsx.match(/\/mapa/g)||[]).length,1);
  assert.match(jsx,/<Link\s+href=\{mapHref\}[\s\S]*?aria-current=\{mapIsCurrent \? 'page' : undefined\}[\s\S]*?<T es="Mapa" en="Map"/);
  assert.match(jsx,/const mapHref = '\/mapa'/);
  assert.match(jsx,/section.id === 'marketplace' && <Link href=\{mapHref\}/);
  assert.match(jsx,/section.id === 'discover' && <Link href="\/eventos"/);
});
test('mobile retains Map inside its existing menu',()=>assert.match(source('MobileHeader.tsx'),/href: '\/mapa', es: 'Mapa', en: 'Map'/));
