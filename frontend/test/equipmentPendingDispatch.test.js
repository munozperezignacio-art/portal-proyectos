import test from 'node:test';
import assert from 'node:assert/strict';
import {processEquipmentPending} from '../../supabase/functions/detectar-reportes-pendientes/equipment.ts';
test('despacho: no pendientes no llama al proveedor; aceptación/error quedan registrados',async()=>{
 const previousFetch=globalThis.fetch,previousDeno=globalThis.Deno;
 let sent=0,results=[];
 const payload={company:'A',name:'Supervisor',day:'2026-11-30',scope:'supervisor',items:[{obra_id:1,obra:'Asturias',equipo_id:1,codigo:'EXC-01',equipo:'Excavadora',clase:'Checklist',fecha:'2026-11-30'}]};
 const mock=jobs=>({rpc:async(name,args)=>{if(name==='collect_equipment_pending_mail')return {data:jobs};results.push(args);return {error:null};},from(){return {select(){return this},eq(){return this},maybeSingle:async()=>({data:{email_sender:'notificaciones@obraxis.cl'},error:null})};}});
 try{
  globalThis.Deno={env:{get:()=> 'TEST_ONLY'}};
  globalThis.fetch=async(url,options)=>{sent++;assert.equal(url,'https://api.resend.com/emails');const body=JSON.parse(options.body);assert.deepEqual(body.to,['supervisor@example.test']);assert.equal(options.headers['Idempotency-Key'],'equipment-pending-1');return {ok:true,json:async()=>({id:'mock-message'})};};
  assert.deepEqual(await processEquipmentPending(mock([])),{equipmentEmails:0});assert.equal(sent,0);
  assert.deepEqual(await processEquipmentPending(mock([{id:1,recipient:'supervisor@example.test',payload}])),{equipmentEmails:1});assert.equal(results[0].p_state,'accepted');
  globalThis.fetch=async()=>{throw Error('timeout');};results=[];
  await processEquipmentPending(mock([{id:2,recipient:'supervisor@example.test',payload}]));assert.equal(results[0].p_state,'uncertain');
 }finally{globalThis.fetch=previousFetch;globalThis.Deno=previousDeno;}
});
