import test from 'node:test';
import assert from 'node:assert/strict';
import { entryMode, entryDestination, visibleBusinessIds } from '../lib/login-entry.ts';
test('only supported modes are selectable and admin cannot be requested here',()=>{
 assert.equal(entryMode('admin'),null);assert.equal(entryMode('agencia'),'agencia');
 assert.equal(entryDestination('empleado','/panel'),'/acceso/empleado');assert.equal(entryDestination(null,'/reserva/example'),'/reserva/example');
 assert.equal(entryDestination(null,'//example.com'),'/perfil');
});
test('entry choice never creates business permissions',()=>{
 assert.deepEqual(visibleBusinessIds('empleado',['owned'],[]),[]);
 assert.deepEqual(visibleBusinessIds('empleado',['owned'],['staff']),['staff']);
 assert.deepEqual(visibleBusinessIds('negocio',['owned'],['staff']),['owned']);
 assert.deepEqual(visibleBusinessIds('agencia',['owned'],['staff','owned']),['owned','staff']);
 assert.deepEqual(visibleBusinessIds('usuario',['owned'],['staff']),[]);
});
