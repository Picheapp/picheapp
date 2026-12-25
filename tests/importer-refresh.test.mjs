import test from 'node:test';
import assert from 'node:assert/strict';
import { compareListing, confirmedPatch, searchText } from '../lib/importer/refresh-plan.ts';
const row={id:'cafe-pr',status:'approved',name:'Café Azul',town:'Ponce',phone:'787 555 1234',website:'https://cafe.example/',hours:'Lun 8–4',address:'Calle A, Ponce'};
const facts={nombre:'Cafe Azul',pueblo:'Ponce',telefono:'7875551234',sitio_web:'https://cafe.example/contacto',horario:null,direccion:'Calle B, Ponce', municipalityVerified:true};
test('no missing data overwrite and no formatting-only updates',()=>assert.deepEqual(compareListing(row, facts),[{field:'address',before:row.address,after:facts.direccion}]));
test('wrong identity or unverified municipality disqualify swaps, name change needs same phone',()=>{
 assert.deepEqual(compareListing(row,{...facts,nombre:'Otro',telefono:'7875554321'}),[]);
 assert.deepEqual(compareListing(row,{...facts,municipalityVerified:false}),[]);
 assert.deepEqual(compareListing(row,{...facts,sitio_web:'https://other.example/'}),[]);
 assert.equal(compareListing(row,{...facts,nombre:'Café Azul II'})[0].field,'name');
});
test('only originally selected matching source/current values are accepted',()=>{
 const [a]=compareListing(row,facts);
 assert.deepEqual(confirmedPatch([a],[a]),{address:a.after});
 assert.equal(confirmedPatch([a],[{...a,after:'Fake'}]),null);
 assert.equal(confirmedPatch([a],[{...a,before:'Stale'}]),null);
 assert.equal(confirmedPatch([a],[{...a,field:'status'}]),null);
 assert.equal(confirmedPatch([a],[]),null);
});
test('search cannot inject wildcard/filters',()=>assert.equal(searchText('%%%_(café),%'),'café'));
