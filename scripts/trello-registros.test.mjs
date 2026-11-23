import test from 'node:test';
import assert from 'node:assert/strict';
import {recordModel,machineryModel,BOARD,FIELD_NAMES} from '../supabase/functions/trello-registros/model.mjs';
import {syncRecord} from '../supabase/functions/trello-registros/trello.mjs';
const form={id:1,empresa:'EMINSG',titulo:'Inspección',campos:[]};
const response={id:24,formulario_id:1,created_at:'2026-11-23T01:00:00Z',inspector:'Ana',proyecto_nombre:'Obra A',respuestas:{}};
test('uses Santiago date, historical form, equipment and explicit missing model',()=>{
 const original={...form,titulo:'Inspección original'};
 const row={...response,respuestas:{_qr_formulario:original,_qr_identidad:{equipo_id:33},qr_equipo:'EXC-01',qr_fecha:'2026-11-20',qr_nombre:'Pedro'}};
 const model=recordModel(row,form,[{id:33,empresa:'EMINSG',marca:'LINKBELT 210X2'},{id:33,empresa:'OTHER',modelo:'Wrong'}]);
 assert.equal(model.values.Fecha,'20-11-2026');assert.equal(model.values['Quién realiza'],'Pedro');assert.equal(model.values.Marca,'LINKBELT');assert.equal(model.values.Modelo,'210X2');assert.match(model.title,/Inspección original/);
 assert.equal(recordModel(response,form).date,'2026-11-22');
 assert.throws(()=>recordModel(response,{...form,empresa:'OTHER'}),/EMINSG/);
});
test('machinery report and questionnaire with same ID remain distinct',()=>{
 const a=recordModel(response,form),b=machineryModel({id:24,empresa:'EMINSG',created_at:response.created_at,fecha:'2026-11-20',operador:'Ana',equipo_tipo:'Excavadora',equipo_patente:'EXC-01',obra_nombre:'Obra A'});
 assert.notEqual(a.marker,b.marker);assert.notEqual(a.pdfName,b.pdfName);assert.equal(b.values.Fecha,'20-11-2026');
});
test('recovers ambiguous create/upload and verifies fields without duplicate card or PDF',async()=>{
 const model=recordModel(response,form),fields=Object.fromEntries(FIELD_NAMES.map((n,i)=>[n,String(i)]));
 const cards=[],attachments=[{id:'old',name:'previous.pdf',isUpload:true,mimeType:'application/pdf',bytes:3},{id:'user',name:'user.pdf',isUpload:true,mimeType:'application/pdf',bytes:3}],items=[];let fail=true,creates=0,uploads=0;
 const api=async(path,method='GET',body)=>{
  if(path.includes('/cards/all'))return cards;
  if(method==='DELETE'){const index=attachments.findIndex(a=>a.id===path.split('/').at(-1));attachments.splice(index,1);return null;}
  if(path==='cards'&&method==='POST'){creates++;const card={id:'card',idBoard:BOARD,idList:body.idList,...body,shortUrl:'https://trello.com/c/test'};cards.push(card);return card;}
  if(path.endsWith('/attachments')){if(method==='POST'){uploads++;attachments.push({id:'file',name:body.get('name'),isUpload:true,mimeType:'application/pdf',bytes:4});if(fail){fail=false;throw new Error('Network timeout after upload');}return attachments[0];}return attachments;}
  if(path.includes('/customField/')){const id=path.split('/')[3];const i=items.find(i=>i.idCustomField===id);if(i)i.value=body.value;else items.push({idCustomField:id,value:body.value});return {};}
  if(path.endsWith('/customFieldItems'))return items;
  if(method==='PUT'){Object.assign(cards[0],body);return cards[0];}return cards[0];
 };
 const options={api,model,listId:'list',fields,pdf:new Uint8Array(4),obsoleteAttachmentId:'old',onCard:async()=>{}};
 await assert.rejects(syncRecord(options),/timeout/);
 assert.ok(attachments.some(a=>a.id==='old'));
 const result=await syncRecord(options);assert.equal(result.cardId,'card');assert.equal(creates,1);assert.equal(uploads,1);
 assert.ok(!attachments.some(a=>a.id==='old'));assert.ok(attachments.some(a=>a.id==='user'));
});
