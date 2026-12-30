import test from 'node:test';
import assert from 'node:assert/strict';
import {workerPendingFields,workerPendingText,pendingSummary} from './workerPendingData.js';

const complete={rut:'11.111.111-1',sueldo_base:900000,tipo_contrato:'Plazo Fijo',afp:'Habitat'};

test('una ficha completa no tiene datos pendientes',()=>{
  assert.deepEqual(workerPendingFields(complete),[]);
  assert.deepEqual(workerPendingFields({...complete,tipo_contrato:'por obra o faena',afp:'Sin Previsión'}),[]);
});

test('detecta cada dato que impide calcular el costo',()=>{
  assert.deepEqual(workerPendingFields({...complete,afp:null}),['afp']);
  assert.deepEqual(workerPendingFields({...complete,afp:'  '}),['afp']);
  assert.deepEqual(workerPendingFields({...complete,tipo_contrato:'No informado'}),['tipo_contrato']);
  assert.deepEqual(workerPendingFields({...complete,tipo_contrato:null}),['tipo_contrato']);
  assert.deepEqual(workerPendingFields({...complete,sueldo_base:0}),['sueldo_base']);
  assert.deepEqual(workerPendingFields({}),['rut','sueldo_base','tipo_contrato','afp']);
  assert.equal(workerPendingText({...complete,afp:'',tipo_contrato:''}),'Tipo de contrato, AFP');
});

test('resume fichas pendientes y cuántas por dato',()=>{
  const summary=pendingSummary([complete,{...complete,afp:''},{...complete,afp:null,tipo_contrato:'No informado'}]);
  assert.equal(summary.total,2);
  assert.deepEqual(summary.fields,[{field:'tipo_contrato',label:'Tipo de contrato',count:1},{field:'afp',label:'AFP',count:2}]);
});
