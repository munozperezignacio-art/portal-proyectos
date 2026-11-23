import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webPdfFiles} from './build-trello-web-pdfs.mjs';
import {webForm} from '../supabase/functions/trello-registros/model.mjs';
import {jsPDF} from '../frontend/node_modules/jspdf/dist/jspdf.node.min.js';
import {generateFormPdf} from '../supabase/functions/trello-registros/pdf.mjs';
test('all renderers and dependencies are exactly from the published web, except runtime injection',()=>{
 for(const [name,expected] of Object.entries(webPdfFiles()))assert.equal(readFileSync(`supabase/functions/trello-registros/${name}`,'utf8').replace(/\r\n/g,'\n'),expected.replace(/\r\n/g,'\n'),name);
});
test('web form uses current definition and its document control',()=>{
 const form=webForm({titulo:'Actual',codigo:'old',campos:{items:[{id:'a',label:'A'}],control_documental:{codigo:'WEB',revision:'2'}}},{respuestas:{_qr_formulario:{titulo:'Old'}}});
 assert.equal(form.titulo,'Actual');assert.equal(form.codigo,'WEB');assert.equal(form.revision,'2');assert.equal(form.campos.length,1);
});
test('web PDF renders questionnaire matrix and page footer',async()=>{
 const form={empresa:'EMINSG',titulo:'Checklist prueba',campos:[{id:'rg33_17_0',label:'EXCAVADORA · Frenos',type:'radio',options:['Bueno','Malo']},{id:'rg33_17_1',label:'EXCAVADORA · Luces',type:'radio',options:['Bueno','Malo']}]};
 const pdf=Buffer.from(await generateFormPdf({form,metadata:{inspector:'Prueba',proyecto_nombre:'Prueba',fecha:'2026-11-23'},answers:{rg33_17_0:'Bueno',rg33_17_1:'Malo'},jsPDF}),'base64').toString('latin1');
 for(const text of ['Pregunta','Frenos','Luces','Bueno','Malo','(X)'])assert.ok(pdf.includes(text),text);
 assert.ok(pdf.includes('23-11-2026'));assert.ok(pdf.includes('gina 1 de 1'));
});
