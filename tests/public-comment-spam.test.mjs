import test from 'node:test';
import assert from 'node:assert/strict';
import { commentSpamReason } from '../lib/public-comment-spam.ts';

test('repetitive flood, link dump and exact normalized repost', () => {
  assert.equal(commentSpamReason('jaja '.repeat(6)), 'repeticion');
  assert.equal(commentSpamReason('😀'.repeat(12)), 'repeticion');
  assert.equal(commentSpamReason('https://a.test https://b.test www.c.test https://d.test'), 'enlaces');
  assert.equal(commentSpamReason('¡¡La comida estuvo fría!!', ['la comida estuvo FRÍA']), 'duplicado');
});

test('allows ratings only, strong criticism, natural emphasis and helpful links', () => {
  for (const body of ['', 'Fatal. No vuelvo jamás.', 'No, no, no: la comida llegó dos horas después.', '¡¡Buenísimoooo!!', 'Menú en https://menu.test y reservas en https://reserve.test']) {
    assert.equal(commentSpamReason(body), null, body);
  }
  assert.equal(commentSpamReason('Gracias', ['Gracias']), null);
  assert.equal(commentSpamReason('¿Tienen menú vegano?', ['Tienen brunch vegano']), null);
});

test('renders feedback only for recognized spam codes', async () => {
  const { commentSpamMessage } = await import('../lib/public-comment-spam.ts');
  assert.match(commentSpamMessage('spam-enlaces'), /enlaces/);
  assert.equal(commentSpamMessage('spam-constructor'), undefined);
  assert.equal(commentSpamMessage('rating'), undefined);
});

test('rechaza solo ataques directos aislados, no críticas ni citas con contexto', () => {
  assert.equal(commentSpamReason('¡Eres un idiota!'), 'ataque');
  assert.equal(commentSpamReason('El servicio fue pésimo y no volvería.'), null);
  assert.equal(commentSpamReason('El empleado me dijo «eres un idiota» cuando pregunté.'), null);
});
