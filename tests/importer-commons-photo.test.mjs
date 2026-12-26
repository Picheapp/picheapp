import test from 'node:test';
import assert from 'node:assert/strict';
import { commonsTitle, verifiedCommonsPhoto } from '../lib/importer/commons-photo.ts';
const source = 'https://commons.wikimedia.org/wiki/File:Business_photo.jpg';
const img = 'https://upload.wikimedia.org/wikipedia/commons/0/01/Business_photo.jpg';
const thumb = 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Business_photo.jpg/640px-Business_photo.jpg';
const metadata = { sha1:'a'.repeat(40), url:img, thumburl:thumb, descriptionurl:source, mime:'image/jpeg', size:2000, extmetadata: { Artist:{value:'<a href="https://commons.wikimedia.org/wiki/User:Test">Ana Pérez</a>'}, LicenseUrl:{value:'https://creativecommons.org/licenses/by/4.0/'} } };
test('restricts user URLs to media file pages under exact Commons hostname',()=>{
  assert.equal(commonsTitle(source),'File:Business_photo.jpg');
  for (const bad of ['https://evil.test/wiki/File:Business.jpg', 'https://commons.wikimedia.org@evil.test/wiki/File:Business.jpg', 'https://commons.wikimedia.org/wiki/File:A%2FB.jpg','https://commons.wikimedia.org/wiki/File:A.svg','https://commons.wikimedia.org/wiki/File:A.jpg?action=raw'])
    assert.equal(commonsTitle(bad),null);
});
test('requires a credited known author, an allowlisted license and first-party Wikimedia asset URLs',()=>{
  const {revision,...rest} = verifiedCommonsPhoto(metadata);
  assert.match(revision,/^[a-f0-9]{64}$/);
  assert.deepEqual(rest,{source,original:img,thumbnail:thumb,author:'Ana Pérez',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'});
  assert.equal(verifiedCommonsPhoto({...metadata,url:'https://other.com/image.jpg'}),null);
  assert.equal(verifiedCommonsPhoto({...metadata,extmetadata:{...metadata.extmetadata,Restrictions:{value:'Personality rights'}}}),null);
  assert.equal(verifiedCommonsPhoto({...metadata,extmetadata:{...metadata.extmetadata,Artist:{value:'Unknown'}}}),null);
  assert.equal(verifiedCommonsPhoto({...metadata,extmetadata:{...metadata.extmetadata,LicenseUrl:{value:'https://creativecommons.org/licenses/by-nc/4.0/'}}}),null);
});

test('attaching requires actual raster bytes to match the same reviewed file revision', async () => {
  const { createHash } = await import('node:crypto');
  const { downloadCommonsPhoto } = await import('../lib/importer/commons-photo.ts');
  const bytes = Uint8Array.from([255,216,255,0,4,9,255,217]);
  const sha1 = createHash('sha1').update(bytes).digest('hex');
  const photo = verifiedCommonsPhoto({...metadata,sha1});
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, img);
      assert.equal(options.redirect, 'error');
      return new Response(bytes, { headers: { 'content-type': 'image/jpeg' } });
    };
    assert.equal((await downloadCommonsPhoto(photo)).ext, 'jpg');
    globalThis.fetch = async () => new Response(Uint8Array.from([255,216,255,5]), { headers: { 'content-type': 'image/jpeg' } });
    await assert.rejects(downloadCommonsPhoto(photo), /cambió/);
    globalThis.fetch = async () => new Response(bytes, { headers: { 'content-type': 'image/jpeg', 'content-length': '999999999' } });
    await assert.rejects(downloadCommonsPhoto(photo), /no admitida/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
