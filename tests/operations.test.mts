import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePeriod, reportingWindow, dailyCounts, summarizeCatalog, listingKind, inPR, sumPaidPayments, csvField, type CatalogRow } from '../lib/operations-metrics.ts';
test('only supported periods, Puerto Rico local midnight',()=>{
  assert.equal(parsePeriod('90'),90);assert.equal(parsePeriod('100000'),30);
  const w=reportingWindow(7,new Date('2026-12-17T02:00:00Z'));
  assert.equal(w.dates.at(-1),'2026-12-16');assert.equal(w.start,'2026-12-10T04:00:00Z');assert.equal(w.end,'2026-12-17T04:00:00.000Z');
  const daily=dailyCounts(w.dates,[{created_at:'2026-12-17T02:00:00Z'},{created_at:'2026-12-17T04:00:00Z'}]);
  assert.equal(daily.at(-1)?.value,1);
});
test('catalog published-only, real coordinate bounds, classification',()=>{
  const row:CatalogRow={id:'a',name:'test',category:'restaurantes',town:'San Juan',status:'approved',bookable:true,booking_mode:'slot',lat:18.4,lng:-66.1,views:10,clicks:2,claimed:true,verified:true,photo_url:'url'};
  const r=summarizeCatalog([row,{...row,id:'b',status:'pending',views:100},{...row,id:'c',lat:0,lng:0,bookable:false,category:'alquileres',booking_mode:'range',views:3}]);
  assert.equal(r.total,3);assert.equal(r.published,2);assert.equal(r.pending,1);assert.equal(r.withCoords,1);assert.equal(r.views,13);assert.equal(r.bookableTables,1);assert.equal(r.rentals,1);
  assert.equal(listingKind(row),'Mesas / restaurantes');assert.equal(inPR(null,null),false);assert.equal(inPR('18.4',-66),false);
});
test('payments count actual paid USD, never sum currencies',()=>{
  assert.equal(sumPaidPayments([{status:'paid',currency:'usd',amount:'1.10'},{status:'pending',currency:'USD',amount:100},{status:'paid',currency:'EUR',amount:200},{status:'paid',currency:'USD',amount:2.23}]),3.33);
});
test('CSV escapes delimiters and spreadsheet formula injection',()=>{
  assert.equal(csvField('a,"b"'),'"a,""b"""');assert.equal(csvField('=1+1'),'"\'=1+1"');assert.equal(csvField('  @x'),'"\'  @x"');assert.equal(csvField(-5),'"-5"');
});

import { groupPins } from '../lib/map-pins.ts';
import { validPoint } from '../lib/towns.ts';
test('map grouping preserves exact points and rejects coordinates outside Puerto Rico',()=>{
  const p={id:'a',lat:18.4,lng:-66.1};const q={...p,id:'b'};const r={id:'c',lat:18.400001,lng:-66.1};
  assert.deepEqual(groupPins([p,q,r]),[[p,q],[r]]);
  assert.equal(validPoint(0,0),null);assert.equal(validPoint(-66,18.4),null);assert.deepEqual(validPoint(18.4,-66.1),[18.4,-66.1]);
});
import { searchDirectory } from '../lib/directory-search.ts';
test('directory search matches accents and several words, ranks names over descriptions',()=>{
  const a={name:'Panadería San José',type:'Panadería',category:'compras',town:'Bayamón',address:'Calle 2',about:''};
  const b={...a,name:'Mercado',about:'panaderia san jose'};
  assert.deepEqual(searchDirectory([b,a],'panaderia san jose','bayamon'),[a,b]);
  assert.deepEqual(searchDirectory([a],'san juan'),[]);
});
