import { registerHooks } from "node:module";
registerHooks({ resolve(specifier, context, next) { if (specifier === "./reglas" || specifier === "./duplicate-review") return next(specifier+".ts",context); return next(specifier,context); } });
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { googleDraftInput, listingDuplicate, googleDraftRow } = await import('../lib/importer/google-draft.ts');
const input = { placeId: 'ChIJ_X', town: 'Bayamón', category: 'restaurantes', mode: 'manual', confirmed: true, name: 'El Café', address: '100 Calle Uno', phone: '(787) 234-5678', source: 'Confirmación directa del propietario' };
test('requires independent confirmation and real manual fields; ignores all provider content and publish flags', () => {
  assert.equal(googleDraftInput({ ...input, confirmed: false }), null);
  assert.equal(googleDraftInput({ ...input, source: '' }), null);
  assert.equal(googleDraftInput({ ...input, mode: 'official', url: 'https://maps.google.com/something' }), null);
  assert.equal(googleDraftInput({ ...input, mode: 'official', url: 'https://google.com.pr/maps' }), null);
  assert.equal(googleDraftInput({ ...input, mode: 'official', url: 'https://maps.google.co.uk/' }), null);
  assert.equal(googleDraftInput({ ...input, source: 'Ficha de Google Maps' }), null);
  const fields = googleDraftInput({ ...input, photo: 'https://google.com/photo', status:'approved', googleName:'Name from Google' });
  const row = googleDraftRow(fields, { name: fields.name, address: fields.address, phone: fields.phone }, 'restaurantes');
  assert.equal(row.status, 'pending');
  assert.equal(row.google_place_id, 'ChIJ_X');
  assert.equal(row.name, 'El Café');
  assert.equal(row.verified, false);
  assert.equal(row.id, googleDraftRow(fields,{ name:'Other source variant'}, 'restaurantes').id);
  assert.equal('photo_url' in row, false);
});
test('recognizes place id regardless of status/town and normalized name+town or phone; preserves clearly distinct branches', () => {
  const current = { name:'El Café', town:'Bayamón', phone:'+1 787-234-5678', address:'100 Calle Uno', google_place_id:'ChIJ_X' };
  const match = (x) => listingDuplicate(current, [{ id:'existing', name:'Otro',town:'Caguas', ...x }])?.id;
  assert.equal(match({ google_place_id: 'ChIJ_X', status: 'pending' }), 'existing');
  assert.equal(match({ name:'El Cafe', town:'Bayamon' }), 'existing');
  assert.equal(match({ name:'Otro nombre', town:'Bayamon', phone:'7872345678' }), 'existing');
  assert.equal(match({ name:'El Café', town:'Bayamón', address:'150 Calle Uno', phone:'7877777777' }), undefined);
  assert.equal(match({ name:'El Café', town:'Bayamón', address:'150 Calle Uno', phone:'7872345678' }), 'existing');
  assert.equal(match({ name:'El Café', town:'Caguas', phone:'7872345678' }), undefined);
});

test('creation route requires admin before database access and does not copy raw provider payload', () => {
  const route = readFileSync(new URL('../app/api/admin/importer/borrador/route.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../app/admin/importer/GoogleDraft.tsx', import.meta.url), 'utf8');
  assert.ok(route.indexOf('if (!await adminId())') < route.indexOf('const c = db()'));
  assert.match(route, /leerWebOficial\(input\.url,/);
  assert.match(route, /if \(known\.data\?\.\[0\]\) return edit/);
  assert.match(route, /insert\(row\)/);
  assert.doesNotMatch(ui, /googleName|googleAddress|googlePhoto|photo_url/);
});

test('the shared importer picker recognizes all 78 municipalities', async () => {
  const { PUEBLOS, municipioImportador } = await import('../lib/importer/municipios.ts');
  assert.equal(new Set(PUEBLOS).size, 78);
  for (const town of ['Aguas Buenas', 'Florida', 'Las Marías', 'Maricao', 'Villalba']) assert.equal(municipioImportador(town), true);
  assert.equal(municipioImportador('not-a-town'), false);
});
