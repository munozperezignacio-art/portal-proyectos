import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFormAnswers, workCatalog, responsibleCatalog, personnelCatalog } from '../../supabase/functions/_shared/formFields.mjs';

test('required controls include choices, photos, signatures, rating and work', () => {
  for (const type of ['text','textarea','date','time','select','radio','checkbox','rating','photo','signature','data_lookup','repeater']) {
    assert.equal(validateFormAnswers([{id:'f',label:'Prueba',type,required:true}],{}).length,1,type);
  }
});
test('calendar and time reject impossible values', () => {
  for (const value of ['2026-02-30','28/10/2026','bad']) assert.ok(validateFormAnswers([{id:'f',type:'date'}],{f:value}).length);
  assert.deepEqual(validateFormAnswers([{id:'f',type:'date'}],{f:'2028-02-29'}),[]);
  for (const value of ['25:00','08:65','8am']) assert.ok(validateFormAnswers([{id:'f',type:'time'}],{f:value}).length);
  assert.deepEqual(validateFormAnswers([{id:'f',type:'time'}],{f:'08:30'}),[]);
});
test('choices and repeated required fields validate on server', () => {
  assert.ok(validateFormAnswers([{id:'f',type:'select',options:['A']}],{f:'B'}).length);
  assert.ok(validateFormAnswers([{id:'f',type:'checkbox',options:['A']}],{f:['B']}).length);
  assert.ok(validateFormAnswers([{id:'f',type:'rating',maxRating:5}],{f:6}).length);
  assert.ok(validateFormAnswers([{id:'f',type:'repeater',subFields:[{id:'d',type:'date',required:true}]}],{f:[{}]}).length);
});
test('work catalog exposes configured ficha data only, not contact or costs', () => {
  const [record] = workCatalog({autofillKeys:['admin_contrato','cliente_email','costos','ubicacion']},[{id:1,nombre:'Obra',centro_gestion_id:7,admin_contrato:'Administrador',cliente_email:'private',costos:500,ubicacion:'Lugar'}]);
  assert.equal(record.admin_contrato,'Administrador');
  assert.equal(record.ubicacion,'Lugar');
  assert.equal(record.cliente_email,undefined);
  assert.equal(record.costos,undefined);
});

test('responsibles include every matching active person, only authorized centers, multiple cargos', () => {
  const people = [
    {id:1,nombre:'Uno',cargo:'Supervisor',centro_gestion_id:7,rut:'PRIVATE'},
    {id:2,nombre:'Dos',cargo:'Supervisor',centro_gestion_id:7},
    {id:3,nombre:'Tres',cargo:'Capataz',centro_gestion_id:9},
    {id:4,nombre:'Otro cargo',cargo:'Operador',centro_gestion_id:7},
    {id:5,nombre:'Terminado',cargo:'Supervisor',centro_gestion_id:7,fecha_vencimiento_contrato:'2026-10-01'},
    {id:6,nombre:'Otra obra',cargo:'Supervisor',centro_gestion_id:9},
    {id:7,nombre:'Futuro',cargo:'Supervisor',centro_gestion_id:7,fecha_inicio_contrato:'2026-11-01'}
  ];
  const assignments = [{trabajador_id:3,centro_gestion_id:7,fecha_inicio:'2026-10-01',fecha_termino:null}];
  const records=responsibleCatalog({cargos:['Supervisor','Capataz']},people,assignments,[{id:7}],'2026-10-28');
  assert.deepEqual(records.map(item=>item.nombre),['Uno','Dos','Tres']);
  assert.ok(records.every(item=>!('rut' in item)));
  assert.deepEqual(responsibleCatalog({cargos:[]},people,assignments,[{id:7}],'2026-10-28'),[]);
});

test('personnel catalog lists only active people of the chosen work and never RUT, pay or contact', () => {
  const people = [
    {id:1,nombre:'Zoila',cargo:'Maestra',area:'Obra gruesa',centro_gestion_id:7,fecha_asig:'2026-03-05',fecha_inicio_contrato:'2026-03-01',rut:'11.111.111-1',sueldo_base:900000,banco:'Banco',fono:'+569',email:'z@x.cl'},
    {id:2,nombre:'Ana',cargo:'Jornal',centro_gestion_id:9},
    {id:3,nombre:'Bruno',cargo:'Capataz',centro_gestion_id:9},
    {id:4,nombre:'Terminado',cargo:'Jornal',centro_gestion_id:7,fecha_vencimiento_contrato:'2026-10-01'},
    {id:5,nombre:'Futuro',cargo:'Jornal',centro_gestion_id:7,fecha_asig:'2026-12-01'},
    {id:6,nombre:'Antiguo',cargo:'Jornal',obra_nombre:' obra siete '}
  ];
  const assignments = [
    {trabajador_id:3,centro_gestion_id:7,fecha_inicio:'2026-10-10',fecha_termino:null},
    {trabajador_id:2,centro_gestion_id:7,fecha_inicio:'2026-01-01',fecha_termino:'2026-02-01'}
  ];
  const field={autofillKeys:['cargo','area','fecha_ingreso_obra','fecha_inicio_contrato','rut','sueldo_base','banco','fono','email']};
  const records=personnelCatalog(field,people,assignments,[{id:7,obra_nombre:'Obra Siete'}],'2026-10-28');
  assert.deepEqual(records.map(item=>item.nombre),['Antiguo','Bruno','Zoila']);
  assert.ok(records.every(item=>item.centro_gestion_id===7));
  const zoila=records.find(item=>item.nombre==='Zoila');
  assert.deepEqual(zoila,{_id:'1:7',_display:'Zoila · Maestra',centro_gestion_id:7,nombre:'Zoila',cargo:'Maestra',area:'Obra gruesa',fecha_ingreso_obra:'05-03-2026',fecha_inicio_contrato:'01-03-2026'});
  assert.equal(records.find(item=>item.nombre==='Bruno').fecha_ingreso_obra,'10-10-2026');
  for (const key of ['rut','sueldo_base','banco','fono','email']) assert.ok(records.every(item=>!(key in item)),key);
  assert.deepEqual(personnelCatalog({cargos:['capataz']},people,assignments,[{id:7}],'2026-10-28').map(item=>item.nombre),['Bruno']);
  assert.deepEqual(personnelCatalog(field,people,assignments,[],'2026-10-28'),[]);
});
