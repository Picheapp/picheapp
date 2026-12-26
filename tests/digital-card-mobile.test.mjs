import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL('../app/tarjeta-digital/'+name,import.meta.url),'utf8');
test('mobile landing shows a real demo before its customization controls',()=>{
 const demo=read('Demo.tsx');
 assert.ok(demo.indexOf('<CardView')>0 && demo.indexOf('<CardView')<demo.indexOf('Ejemplo por profesión'));
 assert.match(read('tarjeta.module.css'),/grid-template-areas:\s*"copy stage"\s*"try stage"/);
});
test('mobile shell is route-scoped and preserves direct registration, calling and price',()=>{
 const page=read('page.tsx'),css=read('tarjeta.module.css');
 assert.match(page,/data-digital-card-landing/);
 assert.match(css,/:has\(\.page\).*\.bnav/);
 assert.match(page,/href="tel:\+19396493930"/);
 assert.match(page,/id="inscribirme"/);
 assert.match(page,/className=\{css\.mobilePrice\}.*individualConnectOffer\.annualCents/);
 assert.match(read('LeadForm.tsx'),/get\('cupon'\)/);
});
