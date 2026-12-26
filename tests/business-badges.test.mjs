import test from 'node:test';
import assert from 'node:assert/strict';
import { businessBadges } from '../lib/business-badges.ts';

test('perfil reclamado exige titular y marca de reclamo', () => {
 assert.deepEqual(businessBadges({ claimed:true },false),[]);
 assert.deepEqual(businessBadges({ owner_id:'owner' },false),[]);
 assert.deepEqual(businessBadges({ claimed:true, owner_id:'owner' },false),['Perfil reclamado']);
});
test('como máximo da un sello de confianza y uno de horario', () => {
 assert.deepEqual(businessBadges({ verified:true, claimed:true, owner_id:'owner' },true),['Perfil reclamado','Horario publicado']);
 assert.deepEqual(businessBadges({ verified:true },false),['Verificado']);
});
test('un plan pagado no genera sellos de confianza', () => {
 assert.deepEqual(businessBadges({ plan:'premium' },false),[]);
});
