import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {verifiedTwilio,receptionIntent,xml} from '../lib/voice-reception.ts';
import {reviewSignals} from '../lib/review-risk.ts';
test('voice auth verifies the exact URL and fields and rejects tampering',()=>{
 const url='https://example.test/api/voice/reception/demo',fields=new URLSearchParams('SpeechResult=Hola&CallSid=CA123'),token='test-secret';
 const sig=createHmac('sha1',token).update(url+'CallSidCA123SpeechResultHola').digest('base64');
 assert.equal(verifiedTwilio(url,fields,token,sig),true);
 assert.equal(verifiedTwilio(url+'?x=1',fields,token,sig),false);
 fields.set('SpeechResult','Otro');assert.equal(verifiedTwilio(url,fields,token,sig),false);
 fields.append('SpeechResult','Hola');assert.equal(verifiedTwilio(url,fields,token,sig),false);
 assert.equal(xml('<hola & "x">'),'&lt;hola &amp; &quot;x&quot;&gt;');
});
test('reception recognizes basic factual intents',()=>{assert.equal(receptionIntent('¿Cuál es su horario?'),'hours');assert.equal(receptionIntent('¿Dónde quedan?'),'address');assert.equal(receptionIntent('Quiero reservar'),'booking');assert.equal(receptionIntent('qué tal'),'unknown');});
test('review risk flags duplicate long text only as signals',()=>{
 const row={listing_id:'demo',rating:5,created_at:'2026-12-18T12:00:00Z',status:'approved',body:'Esta es una reseña de prueba con suficientes caracteres.'};
 const a={...row,id:'1',user_id:'one'},b={...row,id:'2',user_id:'two'};
 assert.equal(reviewSignals([a]).length,0);
 assert.equal(reviewSignals([a,b]).length,2);
 assert.equal(reviewSignals([a,{...b,user_id:'one'}]).length,0);
 assert.equal(reviewSignals([{...a,body:'Muy bueno'},{...b,body:'Muy bueno'}]).length,0);
});
