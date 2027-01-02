import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = read('app/page.tsx');

test('the explore menu only uses real categories, with their own names and no repeats', () => {
  const known = new Map([...read('lib/data.ts').matchAll(/\{ slug: '([^']+)', label: '([^']+)'/g)].map(m => [m[1], m[2]]));
  const links = [...read('lib/explore-groups.ts').matchAll(/\['([^']+)', '([^']+)'\]/g)];
  assert.ok(links.length > 40);
  assert.equal(new Set(links.map(m => m[1])).size, links.length);
  for (const [, slug, label] of links) assert.equal(known.get(slug), label, slug);
});
test('home follows the portal order', () => {
  const order = ['<HomeHero ', 'className="hp-quick"', 'hp-cats"', '<HomeEvents ', '<NearYou ', '<HomeNearbyOffers ', '<TvSlider ', '<HomeToday ', 'hp-dir"', 'hp-market"', '<NewsSlider>', 'className="hp-biz"'];
  const at = order.map(x => home.indexOf(x));
  assert.ok(at.every(i => i > 0), JSON.stringify(at));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});
test('paid hero ads keep their turn, their label and their view count', () => {
  const hero = read('components/HomeHero.tsx');
  assert.ok(home.indexOf('...paidHero') < home.indexOf('...premiumHero'));
  assert.match(hero, /\/api\/ad\?v=/);
  assert.match(hero, /Patrocinado/);
  assert.match(hero, /prefers-reduced-motion/);
});
test('every home photo is credited and the card price comes from the public price list', () => {
  assert.match(home, /homePhotoCredits\.map/);
  assert.match(read('components/HomeAside.tsx'), /individualConnectOffer\.monthlyCents/);
});
