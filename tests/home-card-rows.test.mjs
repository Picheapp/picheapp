import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name=>readFileSync(new URL('../'+name, import.meta.url),'utf8');

test('only recommendations and home events opt in to the desktop grid', ()=>{
 const near=read('components/NearYou.tsx'); const events=read('components/HomeEvents.tsx');
 assert.match(near,/className="hscroll home-desktop-tiles home-recommended-tiles"/);
 assert.match(events,/className="hscroll home-desktop-tiles home-event-tiles"/);
 assert.match(events,/ev-ph-missing/);
 assert.match(events,/photo\.licenseUrl/);
 assert.match(near,/navigator\.geolocation/);
});

test('balanced desktop card styling leaves mobile and installed app layout unchanged', ()=>{
 const css=read('components/v6.css');
 assert.match(css,/@media\s*\(min-width:\s*1024px\)\s*\{[\s\S]*html:not\(\.app-mode\) \.hscroll\.home-desktop-tiles/);
 assert.match(css,/\.hscroll\.home-recommended-tiles[\s\S]*--home-columns:\s*3/);
 assert.match(css,/\.hscroll\.home-event-tiles[\s\S]*--home-columns:\s*4/);
});
