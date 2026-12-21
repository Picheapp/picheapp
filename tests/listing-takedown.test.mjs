import assert from 'node:assert/strict';
import test from 'node:test';
import { listingTakedownAllowed, listingTakedownResultUrl, LISTING_TAKEDOWN_PATCH } from '../lib/listing-takedown.ts';

const approved = {owner_id:'owner-id',status:'approved'};
const owner = {userId:'owner-id',isAdmin:false};

test('only owner or admin may withdraw a public listing', () => {
  assert.equal(listingTakedownAllowed(approved,owner),true);
  assert.equal(listingTakedownAllowed(approved,{userId:'employee',isAdmin:false}),false);
  assert.equal(listingTakedownAllowed(approved,{userId:'admin',isAdmin:true}),true);
  assert.equal(listingTakedownAllowed(approved,{userId:'',isAdmin:true}),false);
  for(const status of ['pending','rejected','paused']) assert.equal(listingTakedownAllowed({...approved,status},owner),false);
  assert.equal(listingTakedownAllowed(null,owner),false);
});
test('withdrawal changes visibility only, and re-publication is an admin review', () => {
  assert.deepEqual(LISTING_TAKEDOWN_PATCH,{status:'pending'});
});
test('only an administrator can return to the Admin dashboard', () => {
  assert.equal(listingTakedownResultUrl('admin',false,'retirada'),'/panel?tab=negocios&visibilidad=retirada');
  assert.equal(listingTakedownResultUrl('admin',true,'retirada'),'/admin?tab=negocios&visibilidad=retirada');
  assert.equal(listingTakedownResultUrl('https://wrong.test',true),'/panel?tab=negocios');
});
