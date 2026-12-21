import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {canSeparateDuplicate} from '../lib/importer/duplicate-review.ts';
const a={address:'101 Calle Loíza, San Juan',phone:'787-555-0110',placeId:'a'};
const b={address:'215 Calle Loíza, San Juan',phone:'787-555-0130',placeId:'b'};
test('a clearly different branch can be reviewed without publishing',()=>{
 assert.equal(canSeparateDuplicate(a,b),true);
});
test('same Places ID, same street number, or uncorroborated address never overrides a duplicate',()=>{
 assert.equal(canSeparateDuplicate(a,{...b,placeId:'a'}),false);
 assert.equal(canSeparateDuplicate(a,{...b,address:'101 calle Loiza, San Juan PR 00911'}),false);
 assert.equal(canSeparateDuplicate(a,{...b,address:'San Juan, PR'}),false);
 assert.equal(canSeparateDuplicate(a,{...b,placeId:null,phone:null}),false);
});
test('repeat stays blocked from the publish API until an explicit admin comparison',()=>{
 const s=readFileSync(new URL('../app/api/admin/importer/review/route.ts',import.meta.url),'utf8');
 const d=readFileSync(new URL('../app/api/admin/importer/duplicado/route.ts',import.meta.url),'utf8');
 assert.match(s,/eq\('estado', 'pendiente'\)/);
 assert.match(d,/adminId\(\)/);
 assert.match(d,/confirmar_sucursal !== true/);
 assert.match(d,/canSeparateDuplicate/);
 assert.match(d,/update\(\{ estado: 'pendiente'/);
 assert.doesNotMatch(d,/from\('listings'\)\.insert/);
});
