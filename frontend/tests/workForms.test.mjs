import test from 'node:test';import assert from 'node:assert/strict';
import {workFormEligible,workFormAutofill,prepareWorkQrForm} from '../../supabase/functions/_shared/workForms.mjs';
const work={id:2,nombre:'Asturias III',centro_gestion_id:20,administrador:'Ana',ubicacion:'Dirección obra'};
const actor={nombre:'Mario',rut:'12345678-5',cargo:'Prevencionista'};
const form={publico_token:'public-token',campos:{items:[{id:'obra',type:'text',label:'Obra'}],control_documental:{centros_gestion_ids:[20]}}};
test('catalog respects work scope and excludes equipment forms',()=>{
 assert(workFormEligible(form,work));assert(!workFormEligible(form,{...work,centro_gestion_id:21}));
 for(const control of [{equipo_checklist_id:4},{tipo_registro:'maquinaria_uso'},{qr_obra:false}])assert(!workFormEligible({...form,campos:{...form.campos,control_documental:control}},work));
 assert(!workFormEligible({...form,campos:[]},work));
});
test('old text and linked work fields are automatically bound',()=>{
 const f={...form,campos:[...form.campos.items,{id:'linked',type:'data_lookup',source:'works',autofillKeys:['ubicacion']}]};
 const result=workFormAutofill(f,work,actor);
 assert.equal(result.answers.obra,'Asturias III');assert.equal(result.answers.linked.obra_id,2);assert.equal(result.answers.linked.ubicacion,'Dirección obra');
 assert.deepEqual(result.locked,['obra','linked']);
});
test('explicit bindings only; victim, dates and signatures are not inferred',()=>{
 const f={campos:[{id:'nombre',type:'text',autoSource:'actor.nombre'},{id:'victima',type:'text',label:'Nombre accidentado'},{id:'firma',type:'signature',autoSource:'actor.nombre'},{id:'fecha',type:'date',required:true}]};
 assert.deepEqual(workFormAutofill(f,work,actor).answers,{nombre:'Mario'});
});
test('responsible requires an unambiguous match with work profile',()=>{
 const f={campos:[{id:'admin',type:'data_lookup',source:'responsibles',label:'Administrador'}]};
 const candidate={_id:'8:20',nombre:'Ana',cargo:'Administrador'};
 assert.equal(workFormAutofill(f,work,actor,{admin:[candidate]}).answers.admin,candidate);
 assert.deepEqual(workFormAutofill(f,work,actor,{admin:[candidate,{...candidate,_id:'9:20'}]}).answers,{});
 assert.deepEqual(workFormAutofill(f,work,actor,{admin:[]}).answers,{});
});
test('autofill does not mutate the stored form or historical answer objects',()=>{
 const snapshot=JSON.stringify(form);workFormAutofill(form,work,actor);assert.equal(JSON.stringify(form),snapshot);
});
test('legacy work alternatives are adapted only in QR context without changing template',()=>{
 const old={campos:[{id:'work',type:'radio',label:'Inspección · Obra, fanea o centro de trabajo',options:['A','Otro']},{id:'work_otro',type:'text',label:'Especificar otro'},{id:'condition',type:'radio',label:'Movilización a obra',options:['Sí','No']}]};
 const before=JSON.stringify(old),adapted=prepareWorkQrForm(old);
 assert.equal(JSON.stringify(old),before);assert.equal(adapted.campos.length,2);assert.equal(adapted.campos[0].type,'text');assert.equal(adapted.campos[1].type,'radio');
 assert.equal(workFormAutofill(adapted,work,actor).answers.work,'Asturias III');
});
