// node --experimental-strip-types --test scripts/connect-inbox.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {selectedLeads,exportRows} from '../lib/connect-inbox.ts';
import {presets} from '../lib/card-presets.ts';
const rows=[{id:'1',name:'Ángel "C"',phone:'+1787',email:null,note:'=1+1',created_at:'2026-12-24',card:'Ana',card_id:'a'},{id:'2',name:'José',phone:null,email:null,note:null,created_at:'2026-12-25',card:'Pedro',card_id:'b'}];
test('buscar sin acentos',()=>assert.equal(selectedLeads(rows,'','angel').length,1));
test('restringir a la tarjeta',()=>assert.equal(selectedLeads(rows,'a','jose').length,0));
test('filtrar por tarjeta',()=>assert.equal(selectedLeads(rows,'b','').length,1));
test('quitar filtros',()=>assert.equal(selectedLeads(rows,'','').length,2));
test('texto de fórmula en CSV',()=>assert(exportRows(rows).includes("'=1+1")));
test('comillas en CSV',()=>assert(exportRows(rows).includes('""C""')));
test('cabecera y dos filas',()=>assert.equal(exportRows(rows).split('\r\n').length,3));
test('plantillas sin duplicar',()=>assert.equal(new Set(presets.map(p=>p[0])).size,16));
