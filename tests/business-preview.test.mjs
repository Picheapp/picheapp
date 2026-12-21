import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewLinks } from '../lib/business-preview.ts';

test('usa el teléfono para llamadas, sin inventar WhatsApp', () => {
  assert.deepEqual(previewLinks({ id:'local', status:'pending', phone:'(787) 555-0100' }),
    { publicHref:null, phoneHref:'tel:7875550100', whatsappHref:null, websiteHref:null });
});
test('la ficha pública solo aparece si está publicada y el WhatsApp explícito conserva país', () => {
  assert.deepEqual(previewLinks({ id:'mi negocio', status:'approved', whatsapp:'+1 (939) 555-0100', website:'example.com' }),
    { publicHref:'/negocio/mi%20negocio', phoneHref:null, whatsappHref:'https://wa.me/19395550100', websiteHref:'https://example.com/' });
  assert.equal(previewLinks({ id:'local', status:'rejected' }).publicHref, null);
});
test('no enlaza entradas inválidas ni protocolos inseguros', () => {
  const links = previewLinks({ id:'local', status:'pending', phone:'787', whatsapp:'sin número', website:'javascript:alert(1)' });
  assert.equal(links.phoneHref, null);
  assert.equal(links.whatsappHref, null);
  assert.equal(links.websiteHref, null);
  assert.equal(previewLinks({ id:'local', status:'approved', website:'https://name:secret@example.com' }).websiteHref, null);
});
