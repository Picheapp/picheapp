import test from 'node:test';
import assert from 'node:assert/strict';
import { guidePaths, caguasGuideItems, verifiedGuidePhoto } from '../lib/editorial-guides.ts';

const origin = 'https://demo.supabase.co';
const cover = origin + '/storage/v1/object/public/listing-photos/test.webp';

test('Caguas has a distinct stable guide included by the sitemap registry', () => {
  assert.equal(guidePaths.caguas, '/guias/restaurantes-caguas');
  assert.equal(new Set(Object.values(guidePaths)).size, Object.values(guidePaths).length);
});

test('accepts only photos published from the configured Pichea listing bucket', () => {
  assert.equal(verifiedGuidePhoto(cover, origin), cover);
  assert.equal(verifiedGuidePhoto(cover + '?tracker=1#alt', origin), cover);
  for (const photo of [null, 'https://other.test/foto.webp', origin + '.example.test/storage/v1/object/public/listing-photos/test.webp',
    origin + '/storage/v1/object/public/news/test.webp', origin + '/storage/v1/object/public/listing-photos/', origin + '/storage/v1/object/public/listing-photos/../secret',
    'http://demo.supabase.co/storage/v1/object/public/listing-photos/test.webp', 'https://someone@demo.supabase.co/storage/v1/object/public/listing-photos/test.webp']) {
    assert.equal(verifiedGuidePhoto(photo, origin), null);
  }
  assert.equal(verifiedGuidePhoto(cover, ''), null);
});

test('filters to distinct published Caguas restaurants; payment does not affect sorting', () => {
  const base = { category:'restaurantes', town:'Caguas', status:'approved' };
  const rows = [
    { ...base, id:'a', name:'Alfa', plan:'premium', featured:true },
    { ...base, id:'b', name:'Beta', town:' CAGUAS, Puerto Rico ', photo_url:cover },
    { ...base, id:'c', name:'Crítico', town:'Caguas Norte' },
    { ...base, id:'d', name:'Sucursal', town:'San Juan' },
    { ...base, id:'e', name:'No aplica', category:'tiendas' },
    { ...base, id:'f', name:'No publicado', status:'pending' },
    { ...base, id:'g', name:'Estado desconocido', status:undefined },
    { ...base, id:'b', name:'Repetido' },
  ];
  assert.deepEqual(caguasGuideItems(rows, origin).map(x=>x.id), ['b','a']);
  assert.deepEqual(caguasGuideItems(rows, origin, 1).map(x=>x.id), ['b']);
});
