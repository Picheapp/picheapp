import test from 'node:test';
import assert from 'node:assert/strict';
import { businessLlms, directoryLlms } from '../lib/llms.ts';
import { areas } from '../lib/ai-business-areas.ts';

test('AI Business lista cada servicio y el contacto', () => {
  const text = businessLlms();
  assert.match(text, /\+1 939-649-3930/);
  for (const a of areas) assert.ok(text.includes(`### ${a.name} (`));
});

test('el directorio incluye contacto, precios y enlace a AI Business', () => {
  const text = directoryLlms({
    listings: [{ id: 'cafe-1', name: 'Café', type: 'Cafetería', town: 'Ponce', about: 'Desayunos\ny café' }],
    categories: [{ slug: 'restaurantes', label: 'Restaurantes' }],
    prices: { pro: 29, premium: 79 },
  });
  assert.match(text, /\+1 939-649-3930/);
  assert.match(text, /Pro, \$29 al mes/);
  assert.match(text, /https:\/\/picheapp\.com\/ai-business\/llms\.txt/);
  assert.match(text, /Cafetería en Ponce — Desayunos y café/);
});
