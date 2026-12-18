import test from 'node:test';
import assert from 'node:assert/strict';
import {requirementChanges,requirementDraft} from '../src/utils/equipmentRequirements.js';
import {renderEquipmentPendingEmail} from '../../supabase/functions/_shared/equipmentPendingEmail.mjs';

const equipment=[
 {id:1,patente:'LOD-01',reporte_obligatorio:true,checklist_obligatorio:true,obligaciones_desde:'2026-11-30'},
 {id:2,patente:'ARR-04',reporte_obligatorio:false,checklist_obligatorio:false,obligaciones_desde:null},
 {id:3,patente:'EXC-01',reporte_obligatorio:true,checklist_obligatorio:false,obligaciones_desde:'2026-11-30'}
];
test('selección masiva: solo guarda equipos que cambiaron y limpia la fecha al quitar la exigencia',()=>{
 assert.deepEqual(requirementChanges(equipment,{},'2026-12-18'),[]);
 assert.deepEqual(requirementChanges(equipment,{1:requirementDraft(equipment[0])},'2026-12-18'),[]);
 const changes=requirementChanges(equipment,{
  1:{reporte:false,checklist:false,desde:'2026-11-30'},
  2:{reporte:false,checklist:true,desde:''},
  3:{reporte:true,checklist:false,desde:'2026-12-18'}
 },'2026-12-18');
 assert.deepEqual(changes,[
  {id:1,patente:'LOD-01',payload:{reporte_obligatorio:false,checklist_obligatorio:false,obligaciones_desde:null}},
  {id:2,patente:'ARR-04',payload:{reporte_obligatorio:false,checklist_obligatorio:true,obligaciones_desde:'2026-12-18'}},
  {id:3,patente:'EXC-01',payload:{reporte_obligatorio:true,checklist_obligatorio:false,obligaciones_desde:'2026-12-18'}}
 ]);
});
test('correo: una fila por equipo, agrupado por obra y con fechas resumidas',()=>{
 const item=(equipo_id,codigo,clase,fecha,obra_id=1,obra='Costanera')=>({obra_id,obra,equipo_id,codigo,equipo:'Excavadora',clase,fecha});
 const days=['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04'];
 const {html,text}=renderEquipmentPendingEmail({company:'EMINSG',name:'Ana',day:'2026-12-05',scope:'company',items:[
  ...days.map(d=>item(1,'LOD-01','Reporte',d)),...days.map(d=>item(1,'LOD-01','Checklist',d)),
  item(2,'EXC-01','Checklist','2026-12-04',2,'Asturias'),item(2,'EXC-01','Checklist','2026-12-05',2,'Asturias')
 ]});
 assert.match(html,/2 equipos con pendientes en 2 obras/);
 assert.equal(html.split('LOD-01').length-1,1,'el equipo aparece una sola vez');
 assert.match(html,/5 días/);assert.match(html,/30-11 al 04-12/);
 assert.ok(!html.includes('01-12-2026'),'no lista cada fecha cuando son muchas');
 assert.match(html,/04-12, 05-12/);
 assert.ok(html.indexOf('Asturias')<html.indexOf('Costanera'));
 assert.match(text,/LOD-01 · Excavadora \| Reporte: 5 días \(30-11 al 04-12\) \| Checklist: 5 días/);
 assert.match(text,/EXC-01 · Excavadora \| Reporte: — \| Checklist: 04-12, 05-12/);
});
