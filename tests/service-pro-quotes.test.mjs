import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AREA_METRO_TOWNS, SERVICE_PRO_PILOT, formatQuoteMessage, parseQuoteMessage } from '../lib/service-pro-quotes.ts';

test('structured scope, timing and optional notes round-trip and fit existing limit', () => {
  const parsed = parseQuoteMessage(formatQuoteMessage({
    scope: '  Reemplazar tubo y probar\n  Incluye materiales. ',
    timing: ' Mañana de 9 a 11 ', notes: 'Garantía de mano de obra.',
  }));
  assert.deepEqual(parsed, {
    scope: 'Reemplazar tubo y probar\n  Incluye materiales.',
    timing: 'Mañana de 9 a 11', notes: 'Garantía de mano de obra.', legacy: false,
  });
  const long = formatQuoteMessage({ scope: 'á'.repeat(3000), timing: 'é'.repeat(3000), notes: 'í'.repeat(3000) });
  assert.ok(long.length <= 1000);
  assert.equal(parseQuoteMessage(long).legacy, false);
});

test('legacy quotes remain readable without invented timing or verification', () => {
  assert.deepEqual(parseQuoteMessage('Materiales incluidos; puedo ir el jueves.'), {
    scope: 'Materiales incluidos; puedo ir el jueves.', timing: '', notes: '', legacy: true,
  });
  assert.equal(parseQuoteMessage('Alcance: texto suelto').legacy, true);
  assert.equal(parseQuoteMessage('').timing, '');
});

test('pilot discoverability covers only the three services and named PR metro towns', () => {
  assert.deepEqual(SERVICE_PRO_PILOT.map(x => x.slug), ['plomero', 'aire-acondicionado', 'lavado-a-presion']);
  assert.ok(AREA_METRO_TOWNS.includes('Bayamón'));
  assert.ok(!AREA_METRO_TOWNS.includes('Ponce'));
});

test('comparison keeps role gating and verified listings require approved owner/category evidence', () => {
  const detail = readFileSync(new URL('../app/tareas/[id]/page.tsx', import.meta.url), 'utf8');
  const actions = readFileSync(new URL('../app/actions/more.ts', import.meta.url), 'utf8');
  assert.match(detail, /if \(!se \|\| !canCompare\) return/);
  assert.match(detail, /mine \|\| Boolean\(se\?\.isAdmin\)/);
  assert.match(detail, /\.eq\('status', 'approved'\)\.eq\('verified', true\)\.eq\('category', t.category\)\.in\('owner_id', providerIds\)/);
  assert.match(actions, /task\?\.user_id !== se.user.id \|\| task.status !== 'open' \|\| q.status !== 'pending'/);
  assert.match(actions, /\.eq\('user_id', se.user.id\)\.eq\('status', 'open'\)/);
});
