import test from 'node:test';
import assert from 'node:assert/strict';
import * as profile from '../lib/business-profile.ts';

test('offers WhatsApp only when its own contact is supplied and usable', () => {
  assert.equal(typeof profile.listingWhatsApp, 'function');
  assert.equal(profile.listingWhatsApp(null, 'Café'), null);
  assert.equal(profile.listingWhatsApp('no tiene', 'Café'), null);
  assert.equal(profile.listingWhatsApp('0000000000', 'Café'), null);
  for (const n of ['(787) 555-0123','+1-787-555-0123','https://wa.me/17875550123?text=Otro']) {
    const result = new URL(profile.listingWhatsApp(n, 'Café & Arte'));
    assert.equal(result.hostname, 'wa.me');
    assert.equal(result.pathname, '/17875550123');
    assert.match(result.searchParams.get('text'), /Café & Arte/);
  }
  assert.equal(profile.listingWhatsApp('https://example.com/17875550123','Café'),null);
});

test('uses an interactive map marker only for a precise business point', () => {
  assert.equal(typeof profile.listingMap, 'function');
  const result = profile.listingMap({lat:18.429,lng:-66.11,name:'Café',town:'San Juan'});
  assert.equal(result.approximate,false);
  assert.equal(new URL(result.embed).searchParams.get('marker'),'18.429,-66.11');
  assert.equal(new URL(result.directions).searchParams.get('destination'),'18.429,-66.11');
});

test('never represents a town fallback or invalid coordinates as the real business point', () => {
  const town = profile.listingMap({lat:0,lng:0,name:'Café',town:'Guaynabo',address:'Av. San Patricio', townCenter:[18.3576,-66.111]});
  assert.equal(town.approximate,true);
  assert.equal(new URL(town.embed).searchParams.has('marker'),false);
  assert.match(new URL(town.directions).searchParams.get('query'),/Café.*Av\. San Patricio.*Guaynabo/);
  const island = profile.listingMap({lat:null,lng:null,name:'Café',town:'Puerto Rico',address:'Puerto Rico'});
  assert.equal(island, null);
  const address = profile.listingMap({name:'Local',town:'',address:'15 Calle Real'});
  assert.equal(address.embed,null);
  assert.match(address.directions,/\/search\//);
});
