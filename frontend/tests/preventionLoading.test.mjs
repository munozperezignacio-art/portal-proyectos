import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPreventionHistory, loadPreventionDetail, preventionLoads, preventionLoadError, PREVENTION_HISTORY_FIELDS} from '../src/utils/preventionLoading.js';

const access = {ready:true,canView:true,canCreate:false,canConfigure:false,compliance:true};
test('no queries before permissions or without view access', () => {
  assert.deepEqual(preventionLoads('', {...access,ready:false}), []);
  assert.deepEqual(preventionLoads('cumplimiento', {...access,canView:false}), []);
});
test('menu/history do not request other sections or configuration', () => {
  assert.deepEqual(preventionLoads('', access), ['history']);
  assert.deepEqual(preventionLoads('respuestas', access), ['history']);
  const loads = preventionLoads('cumplimiento', access);
  assert(!loads.includes('schedule')); assert(!loads.includes('users')); assert(!loads.includes('people'));
  assert(preventionLoads('cumplimiento', {...access,canConfigure:true}).includes('schedule'));
  assert(!preventionLoads('cumplimiento', {...access,compliance:false}).includes('assignments'));
});
test('history is paginated, company scoped and excludes media', async () => {
  assert(!PREVENTION_HISTORY_FIELDS.includes('*'));
  assert(!PREVENTION_HISTORY_FIELDS.includes('firma_url'));
  assert(!PREVENTION_HISTORY_FIELDS.includes('respuestas'));
  const pages=[];
  const db={from(table){assert.equal(table,'prevencion_respuestas');return {
    select(fields){assert.equal(fields,PREVENTION_HISTORY_FIELDS);return this;},
    eq(key,value){assert.equal(key,'prevencion_formularios.empresa');assert.equal(value,'EMINSG');return this;},
    order(key,options){assert.equal(key,'id');assert.equal(options.ascending,false);return this;},
    async range(start,end){pages.push([start,end]);return {data:Array.from({length:start===0?50:3},(_,i)=>({id:start+i}))};}
  };}};
  assert.equal((await loadPreventionHistory(db,'EMINSG')).length,53);
  assert.deepEqual(pages,[[0,49],[50,99]]);
  await assert.rejects(loadPreventionHistory(db,''));
});
test('detail loads exactly the selected record and preserves stored answers', async () => {
  const filters=[];const original={id:2,respuestas:{photo:'original',signature:'original'},firma_url:'signature'};
  const db={from(){return {select(){return this;},eq(...args){filters.push(args);return this;},async single(){return {data:original};}};}};
  assert.equal(await loadPreventionDetail(db,2,'EMINSG'),original);
  assert.deepEqual(filters,[['id',2],['prevencion_formularios.empresa','EMINSG']]);
});
test('detail signs files stored in Storage for display only', async () => {
  const ref='storage://archivos-empresa/EMINSG/checklists/a.png';
  const original={id:3,respuestas:{photo:ref,text:'ok'},firma_url:ref};
  const db={from(){return {select(){return this;},eq(){return this;},async single(){return {data:original};}};},
    storage:{from(bucket){return {async createSignedUrls(paths){return {data:paths.map(p=>({signedUrl:`https://x/sign/${bucket}/${p}`})),error:null};}};}}};
  const detail=await loadPreventionDetail(db,3,'EMINSG');
  assert.equal(detail.respuestas.photo,'https://x/sign/archivos-empresa/EMINSG/checklists/a.png');
  assert.equal(detail.firma_url,'https://x/sign/archivos-empresa/EMINSG/checklists/a.png');
  assert.equal(detail.respuestas.text,'ok');
  assert.equal(original.respuestas.photo,ref);
});
test('denied access is actionable and never reported as empty history', async () => {
  const error={code:'42501',message:'permission denied'};
  assert.match(preventionLoadError(error),/sesión/);
  const db={from(){return {select(){return this;},eq(){return this;},order(){return this;},async range(){return {error};}};}};
  await assert.rejects(loadPreventionHistory(db,'EMINSG'));
});

import {hasNotifiableAnswer, alertAnswerKeys, loadPreventionAlerts, filterPreventionHistory} from '../src/utils/preventionLoading.js';
const alertFields=[
  {id:'estado',type:'radio',options:['Operativo','Revisar','Detener'],notifyAnswers:['Revisar','Detener']},
  {id:'epp',type:'checkbox',options:['Casco','Sin arnés'],notifyAnswers:['Sin arnés']},
  {id:'detalle',type:'select',options:['Leve','Grave'],notifyAnswers:['Grave'],showWhen:{fieldId:'estado',equals:'Operativo'}},
  {id:'cuadrilla',type:'repeater',subFields:[{id:'apto',type:'radio',options:['Sí','No'],notifyAnswers:['No']}]},
  {id:'obs',type:'text'},
];
test('a record alerts only when a marked alternative was answered', () => {
  assert.equal(hasNotifiableAnswer(alertFields,{estado:'Operativo',epp:['Casco']}),false);
  assert.equal(hasNotifiableAnswer(alertFields,{estado:'Revisar'}),true);
  assert.equal(hasNotifiableAnswer(alertFields,{estado:'Operativo',epp:['Casco','Sin arnés']}),true);
  assert.equal(hasNotifiableAnswer({items:alertFields},{estado:'Operativo',cuadrilla:[{apto:'Sí'},{apto:'No'}]}),true);
  // Hidden questions and removed alternatives never alert; no marked alternatives, no alert.
  assert.equal(hasNotifiableAnswer(alertFields,{estado:'Operativo',detalle:'Grave'}),true);
  assert.equal(hasNotifiableAnswer(alertFields.slice(2),{estado:'Operativo',detalle:'Grave'}),false);
  assert.equal(hasNotifiableAnswer([{...alertFields[0],options:['Operativo']}],{estado:'Revisar'}),false);
  assert.equal(hasNotifiableAnswer([{...alertFields[0],notifyAnswers:[]}],{estado:'Revisar'}),false);
  assert.equal(hasNotifiableAnswer(null,{estado:'Revisar'}),false);
});
test('alert lookup reads only the deciding answers, never whole records', async () => {
  assert.deepEqual(alertAnswerKeys(alertFields),['estado','epp','detalle','cuadrilla']);
  assert.deepEqual(alertAnswerKeys([{id:'obs',type:'text'}]),[]);
  const selects=[];
  const db={from(table){const call={table,filters:[]};return {
    select(fields){call.fields=fields;selects.push(call);return this;},
    eq(...args){call.filters.push(args);return this;},
    in(key,values){call.filters.push([key,values]);return table==='prevencion_formularios'
      ?Promise.resolve({data:[{id:7,campos:alertFields.slice(0,2)},{id:8,campos:[{id:'obs',type:'text'}]}]}):this;},
    order(){return this;},
    async range(){return {data:[{id:1,k0:'Operativo',k1:['Casco']},{id:2,k0:'Detener',k1:null},{id:3,k0:'Operativo',k1:['Sin arnés']}]};}
  };}};
  const alerts=await loadPreventionAlerts(db,'EMINSG',[{id:1,formulario_id:7},{id:2,formulario_id:7},{id:4,formulario_id:8}]);
  assert.deepEqual([...alerts].sort(),[2,3]);
  assert.deepEqual(selects.map(c=>[c.table,c.fields]),[['prevencion_formularios','id,campos'],['prevencion_respuestas','id,k0:respuestas->estado,k1:respuestas->epp']]);
  assert.deepEqual(selects[0].filters,[['empresa','EMINSG'],['id',[7,8]]]);
  assert.deepEqual(selects[1].filters,[['formulario_id',7]]);
  assert.equal((await loadPreventionAlerts(db,'',[{id:1,formulario_id:7}])).size,0);
});
test('history search combines text, form, project, dates and alerts', () => {
  const rows=[
    {id:1,formulario_id:7,proyecto_nombre:'IP- MTV LIBERTAD',inspector:'SUAREZ ALARCON',created_at:'2026-12-18T15:00:00',prevencion_formularios:{titulo:'Lista de verificación hincadora',categoria:'PREVENCION'}},
    {id:2,formulario_id:8,proyecto_nombre:'IP- MERCARDO TALCAHUANO',inspector:'SALDIAS RIQUELME',created_at:'2026-12-10T10:00:00',prevencion_formularios:{titulo:'Manipulador telescópico',categoria:'PREVENCION'}},
  ];
  const ids=(filters,alerts)=>filterPreventionHistory(rows,filters,alerts).map(r=>r.id);
  assert.deepEqual(ids({}),[1,2]);
  assert.deepEqual(ids({search:'verificacion  suarez'}),[1]);
  assert.deepEqual(ids({search:'TELESCOPICO'}),[2]);
  assert.deepEqual(ids({search:'saldias libertad'}),[]);
  assert.deepEqual(ids({form:'8'}),[2]);
  assert.deepEqual(ids({project:'IP- MTV LIBERTAD'}),[1]);
  assert.deepEqual(ids({from:'2026-12-11'}),[1]);
  assert.deepEqual(ids({from:'2026-12-10',to:'2026-12-10'}),[2]);
  assert.deepEqual(ids({onlyAlerts:true},new Set([2])),[2]);
  assert.deepEqual(ids({onlyAlerts:true}),[]);
});
