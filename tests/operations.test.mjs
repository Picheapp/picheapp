import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSignals} from '../lib/review-risk.ts';
test('review risk flags duplicate long text only as signals',()=>{
 const row={listing_id:'demo',rating:5,created_at:'2026-12-18T12:00:00Z',status:'approved',body:'Esta es una reseña de prueba con suficientes caracteres.'};
 const a={...row,id:'1',user_id:'one'},b={...row,id:'2',user_id:'two'};
 assert.equal(reviewSignals([a]).length,0);
 assert.equal(reviewSignals([a,b]).length,2);
 assert.equal(reviewSignals([a,{...b,user_id:'one'}]).length,0);
 assert.equal(reviewSignals([{...a,body:'Muy bueno'},{...b,body:'Muy bueno'}]).length,0);
});
