import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, guestCount, prDate, validRating, validMediaHeader } from '../lib/community-rules.ts';
test('waitlist transitions cannot reopen completed or cancelled entries',()=>{
  assert.equal(canTransition('waiting','ready'),true);
  assert.equal(canTransition('waiting','seated'),true);
  assert.equal(canTransition('ready','cancelled'),true);
  assert.equal(canTransition('ready','waiting'),false);
  assert.equal(canTransition('seated','ready'),false);
  assert.equal(canTransition('cancelled','waiting'),false);
});
test('party size and ratings reject invalid external values',()=>{
  for(const v of [0,21,-1,1.2,'','abc',null]) assert.equal(guestCount(v),null);
  assert.equal(guestCount('20'),20);
  for(const v of [0,6,2.5,NaN,'5']) assert.equal(validRating(v),false);
  assert.equal(validRating(5),true);
});
test('visits use Puerto Rico calendar dates at midnight UTC',()=>{
  assert.equal(prDate(new Date('2026-12-18T02:00:00Z')),'2026-12-17');
  assert.equal(prDate(new Date('2026-12-18T04:00:00Z')),'2026-12-18');
});
test('media validation rejects spoofed file signatures',()=>{
  assert.equal(validMediaHeader('image/png',Uint8Array.of(137,80,78,71,13,10,26,10)),true);
  assert.equal(validMediaHeader('image/jpeg',Uint8Array.of(255,216,255)),true);
  assert.equal(validMediaHeader('video/mp4',Uint8Array.of(0,0,0,20,102,116,121,112)),true);
  assert.equal(validMediaHeader('image/png',Uint8Array.of(60,104,116,109,108,62)),false);
  assert.equal(validMediaHeader('image/svg+xml',Uint8Array.of(60,115,118,103)),false);
});
