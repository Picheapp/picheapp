import test from 'node:test';
import assert from 'node:assert/strict';
import { selectAllPending } from '../lib/importer/review-selection.ts';
test('select-all selects pending rows in the current view, not duplicates or approved rows',()=>{
  assert.deepEqual(selectAllPending([{id:'one',estado:'pendiente'},{id:'repeat',estado:'repetido'},{id:'old',estado:'aprobado'}]),['one']);
  assert.deepEqual(selectAllPending([]),[]);
});
test('select-all stays within the review API batch limit',()=>{
  assert.equal(selectAllPending(Array.from({length:250},(_,i)=>({id:String(i),estado:'pendiente'}))).length,200);
});
