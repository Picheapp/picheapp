import test from 'node:test';
import assert from 'node:assert/strict';
import { businessTrialEnabledValue, businessTrialEligible } from '../lib/business-trial-rules.ts';
test('solo disponibilidad válida del ajuste; apagado y errores cierran acceso',()=>{
 assert.equal(businessTrialEnabledValue(null,false),true);
 assert.equal(businessTrialEnabledValue('on',false),true);
 assert.equal(businessTrialEnabledValue('off',false),false);
 assert.equal(businessTrialEnabledValue('unexpected',false),false);
 assert.equal(businessTrialEnabledValue('on',true),false);
});
test('un usuario normal no obtiene una prueba comercial sin ficha que administre',()=>{
 assert.equal(businessTrialEligible({userId:'',isAdmin:true,publishedManaged:3}),false);
 assert.equal(businessTrialEligible({userId:'known',isAdmin:false,publishedManaged:0}),false);
 assert.equal(businessTrialEligible({userId:'known',isAdmin:false,publishedManaged:1}),true);
 assert.equal(businessTrialEligible({userId:'admin',isAdmin:true,publishedManaged:0}),true);
});
