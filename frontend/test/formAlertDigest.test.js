import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFormAlertEmail} from '../../supabase/functions/_shared/formAlertEmail.mjs';
import {renderEquipmentPendingEmail} from '../../supabase/functions/_shared/equipmentPendingEmail.mjs';
import {processFormAlerts} from '../../supabase/functions/detectar-reportes-pendientes/forms.ts';
const alert={response_id:1,obra:'Asturias',form:'Inspección',informant:'Persona <script>',received_at:'2026-12-01T18:00:00Z',matches:[{question:'¿Revisar?',answer:'Personalizada <img>'}]};
const summary={company:'TEST',name:'Supervisor',day:'2026-12-02',record_day:'2026-12-01',alerts:[alert]};
test('templates: empty omitted, alert-only machinery, arbitrary choices escaped, existing branding',()=>{
 assert.equal(renderFormAlertEmail({...summary,alerts:[]}),null);
 const form=renderFormAlertEmail(summary);
 assert.match(form.html,/10:00/);assert.match(form.html,/Personalizada &lt;img&gt;/);
 assert.ok(!form.html.includes('<script>'));assert.match(form.text,/¿Revisar/);
 const equipment=renderEquipmentPendingEmail({...summary,items:[],alerts:[{...alert,equipment:'EXC-1'}]});
 assert.ok(equipment);assert.match(equipment.html,/11:00/);assert.match(equipment.html,/EXC-1/);
 assert.ok(!equipment.html.includes('undefined'));assert.ok(!equipment.html.includes('cargas pendientes'));
});
test('form dispatcher reserves provider idempotency and records errors, no actual emails',async()=>{
 const previousFetch=globalThis.fetch,previousDeno=globalThis.Deno;let calls=0,results=[];
 const mock=jobs=>({rpc:async(name,args)=>name==='collect_form_alert_mail'?{data:jobs}:{data:results.push(args)},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{email_sender:'test@example.invalid'}})})});
 try{
 globalThis.Deno={env:{get:()=> 'TEST_ONLY'}};
 globalThis.fetch=async(url,args)=>{calls++;assert.equal(url,'https://api.resend.com/emails');assert.equal(args.headers['Idempotency-Key'],'form-alert-digest-8');assert.deepEqual(JSON.parse(args.body).to,['test@example.invalid']);return {ok:true,json:async()=>({id:'mock'})};};
 assert.deepEqual(await processFormAlerts(mock([])),{formAlertEmails:0});assert.equal(calls,0);
 const job={id:8,recipient:'test@example.invalid',payload:summary};
 assert.deepEqual(await processFormAlerts(mock([job])),{formAlertEmails:1});assert.equal(results[0].p_state,'accepted');
 globalThis.fetch=async()=>{throw Error('timeout');};results=[];
 await processFormAlerts(mock([job]));assert.equal(results[0].p_state,'uncertain');
 }finally{globalThis.fetch=previousFetch;globalThis.Deno=previousDeno;}
});
