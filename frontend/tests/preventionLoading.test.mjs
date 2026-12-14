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
