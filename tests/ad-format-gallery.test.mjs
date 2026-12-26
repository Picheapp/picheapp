import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root=new URL('../',import.meta.url);
const file=p=>readFileSync(new URL(p,root),'utf8');
test('same gallery renders from the format catalog and has a layout for both sizes',()=>{
 const page=file('app/constructor-anuncios/page.tsx');
 assert.match(page,/<SponsoredDemo today=\{day\} \/>/);
 assert.match(page,/<FormatGallery \/>/);
 const source=file('app/constructor-anuncios/FormatGallery.tsx');
 assert.match(source,/FORMATS\.map/);
 assert.match(source,/<AdMock format=\{format\.key\}/);
 assert.doesNotMatch(source,/matchMedia|innerWidth|userAgent/);
 const css=file('app/constructor-anuncios/format-gallery.module.css');
 assert.match(css,/grid-auto-flow:\s*column/);
 assert.match(css,/scroll-snap-type:\s*x mandatory/);
 assert.match(css,/@container \(min-width: 700px\)/);
 assert.match(css,/grid-template-columns:\s*repeat\(3,/);
});
