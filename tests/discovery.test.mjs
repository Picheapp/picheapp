import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translate} from '../lib/i18n.ts';
import {dashboardTabGroups} from '../components/dashboard-tab-groups.ts';
test('English locale changes interface words but preserves original content',()=>{
 assert.equal(translate('Mi calendario','en'),'My calendar');
 assert.equal(translate('Mi calendario','es'),'Mi calendario');
 assert.equal(translate('Nombre de negocio original','en'),'Nombre de negocio original');
});
test('New modules are grouped by role and do not generate unauthorized links',()=>{
 const profile=dashboardTabGroups('/perfil',[{key:'calendario',label:'A'},{key:'reclamaciones',label:'B'},{key:'trip',label:'C'}]);
 assert.deepEqual(profile.map(x=>x.label),['Mi actividad','Reservas y compras','Más actividad']);
 assert.equal(dashboardTabGroups('/panel',[{key:'reputacion',label:'A'}])[0].label,'Promoción y clientes');
 assert.equal(dashboardTabGroups('/admin',[{key:'reclamaciones',label:'B'}])[0].label,'Directorio y moderación');
});
