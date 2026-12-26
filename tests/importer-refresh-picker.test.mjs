import test from 'node:test';
import assert from 'node:assert/strict';
import { filterListingOptions, listingOptionLabel, readCatalogPage } from '../lib/importer/refresh-picker.ts';

const entries=[
  {id:'first',name:'Café Azul',town:'Bayamón',status:'approved'},
  {id:'second',name:'Café Azul',town:'Guaynabo',status:'pending'},
  {id:'third',name:'La Casa del Pan',town:'Ponce',status:'approved'},
];
test('empty search keeps every option; name and town match regardless of accents and case',()=>{
  assert.equal(filterListingOptions(entries,'  '),entries);
  assert.deepEqual(filterListingOptions(entries,'cafe BAYAMON').map(x=>x.id),['first']);
  assert.deepEqual(filterListingOptions(entries,'guaynabo').map(x=>x.id),['second']);
  assert.deepEqual(filterListingOptions(entries,'sin resultados'),[]);
});
test('location and pending status distinguish similarly named businesses',()=>{
  assert.equal(listingOptionLabel(entries[0]),'Café Azul · Bayamón');
  assert.equal(listingOptionLabel(entries[1]),'Café Azul · Guaynabo · Pendiente');
});
test('catalog pagination accepts only nonnegative safely bounded integers',()=>{
  assert.equal(readCatalogPage(null),0);
  assert.equal(readCatalogPage('4'),4);
  for (const bad of ['','-1','1.5','1e2',' 1','99999999999999999']) assert.equal(readCatalogPage(bad),null);
});
