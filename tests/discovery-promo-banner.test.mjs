import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('the standalone business promo cannot appear above the home category icons, including during route transitions',()=>{
 const css=read('components/v6.css');
 assert.match(css,/\.app-content:has\(> \.home-top\)\s*>\s*\.page-banner\s*\{\s*display:\s*none\s*!important/);
 const banner=read('components/PageBanner.tsx');
 assert.match(banner,/const hidden = path === '\/' \|\| noAdsHere\(path\)/);
});
test('the Explore category screen skips the default business promotion while preserving paid campaigns',()=>{
 const banner=read('components/PageBanner.tsx');
 assert.match(banner,/const showPromo = path !== '\/explorar'/);
 assert.match(banner,/const total = ads\.length \+ Number\(showPromo\)/);
 assert.match(banner,/if \(hidden \|\| total === 0\) return null/);
 assert.match(banner,/\{showPromo && <Link href=\{promo.href\}/);
 assert.match(banner,/\{ads\.map\(/);
});
test('the Publish button in bottom navigation and the home business carousel remain intact',()=>{
 assert.match(read('components/BottomNav.tsx'),/href: '\/publicar', label: 'Publicar'/);
 assert.match(read('app/page.tsx'),/<HeroSlider/);
 assert.match(read('app/page.tsx'),/<HomeListingSlider items=\{items\}/);
});
