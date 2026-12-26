import test from 'node:test';
import assert from 'node:assert/strict';
import { getSubcategories, filterSubcategory, subcategoryHref } from '../lib/subcategories.ts';
const row = (id,type,name=id,category='restaurantes') => ({ id,type,name,category });
const entries = [row('a','Coffee shop'),row('b','Cafetería'),row('c','Pizzería'),row('d','Restaurante','Negocio sin tipo específico'),row('e','Restaurante','Pizza del Pueblo')];
test('groups labels, counts real matches and sorts empty options last', () => {
  const result=getSubcategories('restaurantes','Restaurantes',entries);
  assert.equal(result.find(g=>g.slug==='cafe').count,2);
  assert.equal(result.find(g=>g.slug==='pizza').count,2);
  assert.ok(result.findIndex(g=>!g.count)>result.findLastIndex(g=>g.count>0));
  assert.equal(result.find(g=>g.slug==='restaurante'),undefined);
});
test('selects appropriate listings, no assumptions for an unknown type', () => {
  assert.deepEqual(filterSubcategory('restaurantes','Restaurantes',entries,'pizza').map(x=>x.id),['c','e']);
  assert.equal(filterSubcategory('restaurantes','Restaurantes',entries,'unknown').length,5);
  assert.equal(filterSubcategory('restaurantes','Restaurantes',entries,'sushi').length,0);
});
test('service groups use existing categories and keep empty items after populated ones', () => {
  const services=[{slug:'limpieza',label:'Limpieza',icon:'sparkles'},{slug:'plomero',label:'Plomería',icon:'droplet'}];
  const rows=[row('p','Plomero','Negocio P','plomero')];
  assert.deepEqual(getSubcategories('servicios','Servicios',rows,services).map(x=>[x.slug,x.count]),[['plomero',1],['limpieza',0]]);
  assert.deepEqual(filterSubcategory('servicios','Servicios',rows,'limpieza',services),[]);
});
test('selection preserves existing filters, resets pagination and can return to all', () => {
  assert.equal(subcategoryHref('/explorar/restaurantes',{ab:'1',e:'4',p:'5'},'pizza'),'/explorar/restaurantes?ab=1&e=4&sub=pizza');
  assert.equal(subcategoryHref('/explorar/restaurantes',{ab:'1',p:'2'}),'/explorar/restaurantes?ab=1');
});
