import test from 'node:test';
import assert from 'node:assert/strict';
import * as demand from '../lib/demand-metrics.ts';
const token = (n) => `demand:${String(n).padStart(8,'0')}-1203-4567-8931-222222222222`;
test('campaigns store only recognized source, medium and campaign buckets', ()=>{
  const inputs = new URLSearchParams('utm_source=instagram&utm_medium=cpc&utm_campaign=EVENTOS&untagged=608123456');
  assert.deepEqual(demand.attributionFor(inputs,'https://example.com/private?token=secret','https://picheapp.com'),{source:'instagram',medium:'paid',campaign:'eventos'});
  assert.deepEqual(demand.attributionFor(new URLSearchParams('utm_source=name@example.com&utm_campaign=email'), 'https://evil-google.com/private?token=secret','https://picheapp.com'),{source:'other',medium:'unknown',campaign:null});
  assert.equal(demand.attributionFor(new URLSearchParams(),'https://picheapp.com/a?q=secret','https://picheapp.com'),null);
});
test('demand totals dedupe each search and distinguish zero results from no recorded opens', ()=>{
  const now = Date.parse('2026-12-20T03:20Z');
  const event = (kind, listing_id, n = 30, visitor='visitor1') => ({kind,listing_id,visitor,q:'plomeria',town:'bayamón',created_at:new Date(now-n*60_000).toISOString()});
  const stats=demand.summarizeDemand([event('demand_none_v1',token(1)),event('demand_none_v1',token(1)),event('demand_shown_v1',token(2)),event('demand_shown_v1',token(3)),event('demand_open_v1',token(3),28),event('demand_shown_v1',token(4),2),event('demand_shown_v1',token(5)),event('demand_open_v1',token(5),28,'anotherVisitor')],now);
  assert.deepEqual(stats.totals,{searches:4,noResults:1,noOpen:2,opened:1});
  assert.equal(stats.segments.length,1);
  assert.equal(stats.segments[0].town,'bayamón');
});
test('a search seen twice in conflicting states prefers the initial impression, ignores a pre-impression click from another browser', ()=>{
  const now=Date.parse('2026-12-20T03:20Z');
  const timestamp=(n)=>new Date(now-n*60_000).toISOString();
  const event=(kind,n,visitor)=>({kind,listing_id:token(1),visitor,q:null,town:null,created_at:timestamp(n)});
  const stats=demand.summarizeDemand([event('demand_open_v1',29,'another'),event('demand_shown_v1',30,'id'),event('demand_none_v1',28,'id')],now);
  assert.deepEqual(stats.totals,{searches:1,noResults:0,noOpen:1,opened:0});
  assert.equal(stats.segments.length,0);
});
test('coarsens known subdivisions instead of storing them',()=>{
 assert.equal(demand.municipality('puerta de tierra',['puerta de tierra','san juan']),'san juan');
 assert.equal(demand.municipality('Somebody’s street',['san juan']),null);
});
test('acquisition output reports only known channels and de-dupes a tab event',()=>{
 const asset={listing_id:token(1)+':eventos',visitor:'visitor1',q:'instagram',town:'paid',created_at:'2026-12-20T03:10Z'};
 assert.deepEqual(demand.summarizeAcquisition([asset,asset,{...asset,q:'private-address'},{...asset,listing_id:token(2)+':jane@example.com'}]),[
 {source:'instagram',medium:'paid',campaign:'eventos',sessions:1},{source:'instagram',medium:'paid',campaign:null,sessions:1}]);
});
