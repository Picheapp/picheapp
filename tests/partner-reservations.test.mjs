import test from 'node:test';
import assert from 'node:assert/strict';
import { createSandbox, sandboxDays, demoRestaurants } from '../lib/partner-reservations/engine.mjs';
import { createPartnerHandler } from '../lib/partner-reservations/http.ts';

const fixed=Date.parse('2026-12-21T02:00:00Z');
const date='2026-12-21';
const patio='patio-borincano';
const brisa='brisa-del-muelle';
const admin='pichea_test_123456789012345678901234567890123456789012';
const reader='pichea_test_abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNO';
const neighbor='pichea_test_987654321098765432109876543210987654321098';
const cred=JSON.stringify([{token:admin,restaurant:patio,write:true},{token:reader,restaurant:patio,write:false},{token:neighbor,restaurant:brisa,write:true}]);
const body={date,time:'18:00',party:8};
function fixture(credential=cred){
 let id=0;
 return createPartnerHandler({sandbox:createSandbox({clock:()=>fixed,id:()=>String(++id)}),credentials:credential,enabled:true});
}
function req(path,options={}){
 const h=new Headers({'Content-Type':'application/json','Authorization':'Bearer '+(options.token??admin)});
 if(options.key)h.set('Idempotency-Key',options.key);
 return new Request('http://localhost:3000/api/partner/v1/'+path,{method:options.method??'GET',headers:h,body:options.body===undefined?undefined:JSON.stringify(options.body)});
}

test('un visitante solo puede usar fechas de la ventana de prueba en Puerto Rico',()=>{
 const days=sandboxDays(fixed);
 assert.equal(days[0],'2026-12-20');
 assert.equal(days.length,7);
 assert.ok(demoRestaurants[patio].name!==demoRestaurants[brisa].name);
 const sandbox=createSandbox({clock:()=>fixed,id:()=> 'demo'});
 assert.equal(sandbox.availability(patio,'2026-02-31',2).ok,false);
 assert.equal(sandbox.availability(patio,'2027-05-02',2).ok,false);
 assert.equal(sandbox.availability(patio,date,0).ok,false);
 assert.equal(sandbox.availability(patio,date,2).ok,true);
});
test('rutas requieren credenciales, separan restaurantes y limitan a lectura',async()=>{
 const h=fixture();
 const path=patio+'/availability?date='+date+'&party=2';
 assert.equal((await h(req(path,{token:'invalid'}))).status,401);
 assert.equal((await h(req(path,{token:neighbor}))).status,404);
 assert.equal((await h(req(path,{token:reader}))).status,200);
 const blocked=await h(req(patio+'/reservations',{method:'POST',body,token:reader,key:'first-attempt'}));
 assert.equal(blocked.status,403);
 assert.equal((await h(req(path,{token:admin}),{allowedHost:false})).status,404);
 const ambiguous=fixture(JSON.stringify([{token:admin,restaurant:patio},{token:admin,restaurant:brisa}]));
 assert.equal((await ambiguous(req(path))).status,401);
});
test('agotamiento atómico, reintento idempotente y cancelación aislada',async()=>{
 const h=fixture();
 const path=patio+'/reservations';
 const create=(key, payload=body)=>h(req(path,{method:'POST',body:payload,key}));
 const [first,second]=await Promise.all([create('first-attempt'),create('second-attempt')]);
 assert.equal(first.status,201);assert.equal(second.status,409);
 const saved=await first.json();
 const retry=await create('first-attempt');
 assert.equal(retry.status,200);
 assert.deepEqual(await retry.json(),saved);
 assert.equal((await create('first-attempt',{...body,party:7})).status,409);
 const denied=await h(req(brisa+'/reservations/'+saved.reservation.id,{method:'DELETE',token:neighbor}));
 assert.equal(denied.status,404);
 const cancelled=await h(req(path+'/'+saved.reservation.id,{method:'DELETE'}));
 assert.equal(cancelled.status,200);
 assert.equal((await cancelled.json()).reservation.state,'cancelled');
 assert.equal((await h(req(path+'/'+saved.reservation.id,{method:'DELETE'}))).status,200);
 assert.equal((await create('new-attempt')).status,201);
});
test('pide clave para reservar y rechaza PII o parámetros desconocidos',async()=>{
 const h=fixture();
 const path=patio+'/reservations';
 assert.equal((await h(req(path,{method:'POST',body}))).status,400);
 assert.equal((await h(req(path,{method:'POST',key:'first-attempt',body:{...body,email:'sample@example.invalid'}}))).status,400);
 const response=await h(req(patio+'/availability?date='+date+'&party=2&party=8'));
 assert.equal(response.status,400);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
});
