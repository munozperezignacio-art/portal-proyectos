import test from 'node:test';
import assert from 'node:assert/strict';
import {preventionDetailEntries, countDetailImages, detailAlerts} from '../src/utils/preventionDetail.js';

const png='data:image/png;base64,AAAA';
const signed='https://x.supabase.co/storage/v1/object/sign/archivos-empresa/E/a.jpg?token=t';
const campos=[
  {id:'sec',type:'heading',label:'Inspección visual'},
  {id:'nota',type:'instructions',label:'Lea antes de responder'},
  {id:'qr_rut',type:'text',label:'RUT de quien registra'},
  {id:'lrb18_36_8',type:'radio',label:'Sistema hidráulico · Mangueras',options:['Bueno','Malo','n/a'],notifyAnswers:['Malo']},
  {id:'falla',type:'text',label:'Describa la falla',showWhen:{fieldId:'lrb18_36_8',equals:'Malo'}},
  {id:'oculta',type:'text',label:'No aplica',showWhen:{fieldId:'lrb18_36_8',equals:'Bueno'}},
  {id:'fecha',type:'date',label:'Fecha'},
  {id:'epp',type:'checkbox',label:'EPP',options:['Casco','Guantes']},
  {id:'obra',type:'data_lookup',label:'Obra'},
  {id:'lrb18_27',type:'attachments',label:'Fotografías'},
  {id:'lrb18_33',type:'signature',label:'Firma del operador'},
  {id:'cuadrilla',type:'repeater',label:'Cuadrilla',subFields:[{id:'n',type:'text',label:'Nombre'},{id:'f',type:'signature',label:'Firma'}]},
];
const detail={id:94,firma_url:null,prevencion_formularios:{titulo:'Plantilla actual',campos:[{id:'qr_rut',type:'text',label:'Etiqueta nueva'}]},respuestas:{
  _qr_formulario:{titulo:'Lista LRB 18',campos:{items:campos}},_qr_identidad:{fecha:'2026-12-18'},
  qr_rut:'171591422',lrb18_36_8:'Malo',falla:'Fuga',oculta:'no debe verse',fecha:'2026-12-18',epp:['Casco','Guantes'],
  obra:{_id:'1',_display:'IP- ASTURIAS III'},lrb18_27:[{data:signed,name:'1000298231.jpg'}],lrb18_33:png,
  cuadrilla:[{n:'Ana',f:png}],antiguo:'valor previo'}};

test('detail lists every question by its label, in form order, without raw data', () => {
  const entries=preventionDetailEntries(detail);
  assert.deepEqual(entries.map(e=>[e.kind,e.label]),[
    ['heading','Inspección visual'],['text','RUT de quien registra'],['text','Sistema hidráulico · Mangueras'],['text','Describa la falla'],
    ['text','Fecha'],['text','EPP'],['text','Obra'],['images','Fotografías'],['images','Firma del operador'],['rows','Cuadrilla'],
    ['text','Dato sin pregunta asociada (antiguo)']]);
  const text=label=>entries.find(e=>e.label===label).text;
  assert.equal(text('RUT de quien registra'),'171591422');
  assert.equal(text('Fecha'),'18-12-2026');
  assert.equal(text('EPP'),'Casco, Guantes');
  assert.equal(text('Obra'),'IP- ASTURIAS III');
  assert.equal(entries[2].alert,true);
  assert.equal(entries[1].alert,false);
  assert(!JSON.stringify(entries.filter(e=>e.kind==='text')).includes('http'));
});
test('images and signatures are separate entries so the screen can keep them hidden', () => {
  const entries=preventionDetailEntries(detail);
  assert.deepEqual(entries[7].files,[{src:signed,name:'1000298231.jpg'}]);
  assert.equal(entries[8].signature,true);
  assert.deepEqual(entries[9].rows[0].map(e=>[e.kind,e.label]),[['text','Nombre'],['images','Firma']]);
  assert.equal(countDetailImages(entries),3);
});
test('falls back to the current template, the record signature and empty answers', () => {
  const entries=preventionDetailEntries({firma_url:png,respuestas:{a:''},prevencion_formularios:{campos:[
    {id:'a',type:'text',label:'Observación'},{id:'c',type:'checkbox',label:'Riesgos',options:['x']},{id:'s',type:'signature',label:'Firma'},{id:'p',type:'photo',label:'Foto'},{id:'r',type:'repeater',label:'Grupo',subFields:[]}]}});
  assert.deepEqual(entries.map(e=>e.text||e.kind),['Sin respuesta','Sin alternativas marcadas','images','Sin respuesta','Sin registros']);
  assert.deepEqual(preventionDetailEntries({}),[]);
  assert.deepEqual(preventionDetailEntries({respuestas:{observacion:'Contenido conservado'}}).map(e=>e.text),['Contenido conservado']);
});
test('alert summary lists flagged questions, including those inside repeated groups', () => {
  assert.deepEqual(detailAlerts(preventionDetailEntries(detail)),[{label:'Sistema hidráulico · Mangueras',text:'Malo'}]);
  const fields=[{id:'g',type:'repeater',label:'Cuadrilla',subFields:[{id:'apto',type:'radio',label:'Apto',options:['Sí','No'],notifyAnswers:['No']}]}];
  assert.deepEqual(detailAlerts(preventionDetailEntries({respuestas:{g:[{apto:'Sí'},{apto:'No'}]},prevencion_formularios:{campos:fields}})),[{label:'Cuadrilla · Registro 2 · Apto',text:'No'}]);
  assert.deepEqual(detailAlerts(preventionDetailEntries({respuestas:{g:[{apto:'Sí'}]},prevencion_formularios:{campos:fields}})),[]);
});
