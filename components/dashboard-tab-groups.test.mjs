import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { dashboardTabGroups } from './dashboard-tab-groups.ts';

test('business shell groups full routes and preserves objects with href and badges', () => {
  const tabs = [
    {key:'reservas',label:'Reservas',badge:3},
    {key:'ventas',label:'Ventas',href:'/panel/ventas'},
    {key:'resumen',label:'Resumen'},
    {key:'mensajes',label:'Mensajes',badge:5},
  ];
  const groups = dashboardTabGroups('/panel', tabs);
  assert.deepEqual(groups.map(g=>g.label),['Vista general','Negocio y agenda','Ventas y finanzas','Promoción y clientes']);
  assert.equal(groups[0].tabs[0],tabs[2]);
  assert.equal(groups[1].tabs[0],tabs[0]);
  assert.equal(groups[2].tabs[0],tabs[1]);
  assert.equal(groups[3].tabs[0],tabs[3]);
});

test('admin subroutes inherit groups, and the user role subset never gains options', () => {
  const group = dashboardTabGroups('/admin/anuncios', [{key:'anuncios',label:'Anuncios',href:'/admin/anuncios'}]);
  assert.deepEqual(group.map(g=>g.label),['Operaciones y ventas']);
  assert.equal(group[0].tabs.length,1);
  assert.equal(dashboardTabGroups('/otro',[{key:'ajustes',label:'Ajustes'}]),null);
});

test('covers other dashboard bases and keeps future visible entries in a labeled fallback', () => {
  for (const [base,key,title] of [['/perfil','ajustes','Mi cuenta'],['/vender','mensajes','Ventas'],['/sistema','roles','Acceso y moderación']]) {
    const tabs = [{key,label:key},{key:'future',label:'Futuro',badge:2}];
    const groups = dashboardTabGroups(base,tabs);
    assert.deepEqual(groups.map(g=>g.label),[title,'Más opciones']);
    assert.equal(groups[1].tabs[0],tabs[1]);
  }
});
