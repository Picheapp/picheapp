import test from 'node:test';
import assert from 'node:assert/strict';
import { taxBreakdown, taxRate, canEditListingTax, parseCents } from '../lib/listing-tax.ts';
test('solo propietario o administrador autenticado',()=>{
 assert.equal(canEditListingTax({userId:'a',isAdmin:false},'a'),true);
 assert.equal(canEditListingTax({userId:'b',isAdmin:false},'a'),false);
 assert.equal(canEditListingTax({userId:'b',isAdmin:true},null),true);
 assert.equal(canEditListingTax({userId:'',isAdmin:true},null),false);
});
test('decimal exacto, incluido, añadido o sin tasa definida',()=>{
 assert.equal(taxRate('11,50'),1150); assert.equal(taxRate('11.502'),null);
 assert.equal(taxRate('100.01'),null); assert.equal(parseCents('12.99'),1299);
 assert.equal(parseCents('1e2'),null);
 assert.deepEqual(taxBreakdown(10000,'add',1000),{subtotal:10000,tax:1000,total:11000});
 assert.deepEqual(taxBreakdown(11000,'included',1000),{subtotal:10000,tax:1000,total:11000});
 assert.deepEqual(taxBreakdown(101,'add',1000),{subtotal:101,tax:10,total:111});
 assert.deepEqual(taxBreakdown(10000,'none',null),{subtotal:10000,tax:0,total:10000});
 assert.equal(taxBreakdown(10000,'add',null),null);
 assert.equal(taxBreakdown(10000,'unset',1000),null);
});
