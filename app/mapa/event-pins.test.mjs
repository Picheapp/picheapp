import assert from 'node:assert/strict';
import test from 'node:test';
import { agendaCategory, eventPins, groupEventPins, matchesFilter } from './event-pins.ts';

const id = 'aaaaaaaa-4444-4444-4444-000000000000';
const now = Date.parse('2026-12-18T13:00:00-04:00');
const native = {id, status:'approved', title:'Concierto', town:'Caguas', venue:'Bellas Artes', starts_at:'2026-12-19T20:00:00-04:00'};
const editorial = {slug:'festival',title:'Festival',town:'Caguas',venue:'Plaza', startsAt:'2026-12-17T09:00:00-04:00',endsAt:'2026-12-19T00:00:00-04:00',date:'17 al 18 de diciembre'};
const coords=(town)=>town==='Caguas'?[18.235,-66.035]:null;

test('routes native and ongoing editorial events to distinct curated URLs; deduplicates pins',()=>{
 const pins = eventPins([native,native],[editorial,editorial],coords,now);
 assert.deepEqual(pins.map(({id,href,kind,approximate})=>({id,href,kind,approximate})), [
  {id:'event-native:'+id,href:'/eventos/'+id,kind:'event',approximate:true},
  {id:'event-editorial:festival',href:'/cartelera/festival',kind:'event',approximate:true}
 ]);
 assert.equal(groupEventPins(pins).length,1);
 assert.equal(groupEventPins(pins)[0].length,2);
});
test('rejects unapproved, expired, unsafe IDs, invalid timestamps, and unknown towns',()=>{
 assert.deepEqual(eventPins([{...native,status:'pending'},{...native,town:'Indefinido'},{...native,id:'../test'},{...native,starts_at:'2026-12-18T12:59:00-04:00'}],
  [{...editorial,endsAt:'2026-12-18T13:00:00-04:00'},{...editorial,slug:'../unsafe'},{...editorial,startsAt:'unknown'}],coords,now),[]);
});
test('business hours filter preserves events but still filters closed businesses',()=>{
 const [e]=eventPins([native],[],coords,now);
 assert.equal(matchesFilter(e,agendaCategory,true,()=>false),true);
 assert.equal(matchesFilter(e,'restaurantes',true,()=>true),false);
 const business={kind:'business',cat:'restaurantes'};
 assert.equal(matchesFilter(business,'',true,()=>false),false);
 assert.equal(matchesFilter(business,'',true,()=>true),true);
});

test('editorial pins keep the poster and venue, with a town fallback for invalid points',()=>{
  const poster='/cartelera-photos/concierto.webp';
  const [pin, fallback]=eventPins([],[
    {...editorial,point:[18.22,-66.01],poster},
    {...editorial,slug:'otro',point:[0,0],poster}
  ],coords,now);
  assert.deepEqual([pin.lat,pin.lng,pin.approximate,pin.photo],[18.22,-66.01,false,poster]);
  assert.deepEqual([fallback.lat,fallback.lng,fallback.approximate,fallback.photo],[18.235,-66.035,true,poster]);
});
