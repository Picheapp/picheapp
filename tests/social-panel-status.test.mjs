import test from 'node:test';
import assert from 'node:assert/strict';
import { explainMetaError, instagramPermalink, instagramTokenNotice } from '../lib/social-ai/panel-status.ts';
test('distingue vencimiento desconocido, cercano, pasado y lejano',()=>{
 const now=Date.parse('2026-12-23T00:00:00Z');
 assert.equal(instagramTokenNotice(undefined,now).level,'unknown');
 assert.equal(instagramTokenNotice('not-a-date',now).level,'unknown');
 assert.equal(instagramTokenNotice('2026-12-30T00:00:00Z',now).level,'soon');
 assert.equal(instagramTokenNotice('2026-12-31T00:00:00Z',now).level,'ok');
 assert.equal(instagramTokenNotice('2026-12-23T00:00:00Z',now).level,'expired');
});
test('solo abre enlaces HTTPS de una publicación de Instagram',()=>{
 assert.equal(instagramPermalink('https://www.instagram.com/p/test-123/?utm_source=x'),'https://www.instagram.com/p/test-123/');
 assert.equal(instagramPermalink('https://www.instagram.com.evil.test/p/test-123/'),null);
 assert.equal(instagramPermalink('https://foo@www.instagram.com/p/test-123/'),null);
 assert.equal(instagramPermalink('https://www.instagram.com/p/%2fsecret/'),null);
 assert.equal(instagramPermalink('https://www.instagram.com/pichea.pr/'),null);
});
test('guía distinta para procesamiento de imagen y token rechazado',()=>{
 assert.match(explainMetaError('Meta rechazó la solicitud (HTTP 400, código 9007).'),/contenedor original/);
 assert.match(explainMetaError('Meta rechazó la solicitud (HTTP 401, código 190).'),/renueva/);
 assert.equal(explainMetaError('Error no clasificado'),null);
});
