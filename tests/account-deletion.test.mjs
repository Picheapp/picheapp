import test from 'node:test';
import assert from 'node:assert/strict';
import { queueAccountDeletion } from '../lib/account-deletion.mjs';
const approved = new FormData();
approved.set('confirm', 'yes');
test('rejects signed-out submissions without writing', async () => {
  assert.equal(await queueAccountDeletion({form:approved,user:null,find: assert.fail,write: assert.fail}), 'login');
});
test('requires explicit confirmation', async () => {
  assert.equal(await queueAccountDeletion({form:new FormData(),user:{id:'owner'},find:assert.fail,write:assert.fail}), 'confirm');
});
test('uses only the signed-in account, never a submitted ID', async () => {
  const form = new FormData();
  form.set('confirm','yes');
  form.set('userId','someone-else');
  const status=await queueAccountDeletion({form,user:{id:'owner'},find:async id=>{assert.equal(id,'owner');return false;},write:async id=>assert.equal(id,'owner')});
  assert.equal(status,'received');
});
test('does not create a duplicate if a request is already pending', async () => {
  assert.equal(await queueAccountDeletion({form:approved,user:{id:'owner'},find:async()=>true,write:assert.fail}), 'pending');
});
test('a failed write is never reported as a received request', async () => {
  assert.equal(await queueAccountDeletion({form:approved,user:{id:'owner'},find:async()=>false,write:async()=>{throw Error('unavailable');}}), 'error');
});
