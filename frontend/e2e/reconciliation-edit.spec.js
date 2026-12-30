import {test,expect} from '@playwright/test';
// A conciliated day of three piles of S3 (465, 466, 467), loaded from a spreadsheet with its trace fields.
// Pile 468 (S3) is free, 469 belongs to another day and 470 is of another front.
function fixture(){
 const element=(n,frente,sesion_id=null)=>({id:`p${n}`,partida_id:1,numero:String(n),etapa:'General',norte:5921000,este:668100+(n-465)*2,frente,longitud_diseno:4,sesion_id,topografia:{},revision_topografia:0});
 const row=(n,longitud)=>({element_id:`p${n}`,numero:String(n),terminada:true,equipo:'IMPACT 460',paladas:6.3,paladas_planilla:6,ajuste_paladas:0.3,volumen_cuchara:0.9,volumen:5.67,longitud,diametro_equivalente:1,origen:'excel_historico'});
 return {actor:'u1',can_configure:true,settings:[{obra_id:99,partida_id:1,activa_desde:'2026-12-20',revision:1,datos_fijos:{volumen_cuchara:'0.5'}}],
  elements:[element(465,'S3','s1'),element(466,'S3','s1'),element(467,'S3','s1'),element(468,'S3'),element(469,'S3','s2'),element(470,'S2')],
  sessions:[{id:'s1',partida_id:1,fecha:'2026-12-10',estado:'historica',revision:3,report_ids:[71],datos:{pilas:[row(465,6.67),row(466,4.7),row(467,4.6)],observaciones:'Carga histórica'}},
   {id:'s2',partida_id:1,fecha:'2026-12-11',estado:'historica',revision:1,report_ids:[72],datos:{pilas:[row(469,4.5)]}}],
  protocols:[{id:'pr1',sesion_id:'s2',estado:'borrador',tipo:'ejecucion',fecha:'2026-12-11',snapshot:{pilas:[]}}],users:[],crews:[],
  reports:[{id:71,partida_id:1,cantidad:3,fecha:'2026-12-10'},{id:72,partida_id:1,cantidad:1,fecha:'2026-12-11'}]};
}
async function open(page){
 const state=fixture(),edits=[],errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/__reconciliation-test',async route=>{
  const {name,payload}=route.request().postDataJSON();
  if(name==='work_fronts_api')return route.fulfill({json:{data:[{id:71,cantidad:3,frente:'S3'},{id:72,cantidad:1,frente:'S3'}],error:null}});
  if(payload.p_action==='state')return route.fulfill({json:{data:state,error:null}});
  expect(payload.p_action).toBe('edit_reconcile');edits.push(payload.p_data);
  const session=state.sessions.find(s=>s.id===payload.p_data.id);
  session.datos={...session.datos,pilas:payload.p_data.datos.pilas};session.revision+=1;
  for(const e of state.elements)if(e.sesion_id===session.id||session.datos.pilas.some(p=>p.element_id===e.id))e.sesion_id=session.datos.pilas.some(p=>p.element_id===e.id)?session.id:null;
  return route.fulfill({json:{data:session,error:null}});
 });
 await page.route('https://**',route=>route.abort());
 await page.goto('/e2e/fixtures/reconciliation-edit.html');
 await page.getByRole('button',{name:/^Conciliaciones/}).click();
 return {edits,errors};
}

test('corrige el largo de una pila conciliada sin deshacer el día',async({page})=>{
 const {edits,errors}=await open(page);
 // A day with a protocol stays protected: it offers neither editing nor undoing.
 await expect(page.getByRole('button',{name:/^Editar conciliación/})).toHaveCount(1);
 await page.getByRole('button',{name:'Editar conciliación del 10-12-2026'}).click();
 const panel=page.getByRole('dialog');
 const save=panel.getByRole('button',{name:'Guardar cambios'});
 await expect(save).toBeDisabled();
 await panel.getByLabel('Longitud m pila 465').fill('4.67');
 await expect(panel.getByText('1 pila modificada. El avance no cambia.')).toBeVisible();
 await save.click();
 await expect(panel).toBeHidden();
 expect(edits).toHaveLength(1);
 expect(edits[0]).toMatchObject({id:'s1',partida_id:1,revision:3});
 const [first,second]=edits[0].datos.pilas;
 // Only the corrected value and the diameter derived from it change; the trace of the load stays.
 expect(first).toMatchObject({element_id:'p465',longitud:'4.67',paladas:6.3,volumen:5.67,paladas_planilla:6,ajuste_paladas:0.3,equipo:'IMPACT 460',origen:'excel_historico'});
 expect(first.diametro_equivalente).toBeCloseTo(Math.sqrt(4*5.67/(Math.PI*4.67)),5);
 expect(second).toEqual(fixture().sessions[0].datos.pilas[1]);
 expect(errors).toEqual([]);
});

test('las paladas recalculan el volumen con la pala de la pila',async({page})=>{
 const {edits}=await open(page);
 await page.getByRole('button',{name:'Editar conciliación del 10-12-2026'}).click();
 const panel=page.getByRole('dialog');
 await panel.getByLabel('Paladas pila 466').fill('7');
 await expect(panel.getByLabel('Volumen m³ pila 466')).toHaveValue('6.3');
 await panel.getByLabel('Paladas pila 466').fill('');
 await expect(panel.getByRole('button',{name:'Guardar cambios'})).toBeDisabled();
 await expect(panel.getByText('Completa paladas y longitud de la pila 466.')).toBeVisible();
 await panel.getByLabel('Paladas pila 466').fill('7');
 await panel.getByRole('button',{name:'Guardar cambios'}).click();
 await expect(panel).toBeHidden();
 expect(edits[0].datos.pilas[1]).toMatchObject({paladas:'7',volumen:6.3,volumen_cuchara:0.9});
});

test('cambia una pila del día por otra disponible del mismo frente',async({page})=>{
 const {edits}=await open(page);
 await page.getByRole('button',{name:'Editar conciliación del 10-12-2026'}).click();
 const panel=page.getByRole('dialog'),save=panel.getByRole('button',{name:'Guardar cambios'});
 await panel.getByRole('button',{name:'Quitar pila 467'}).click();
 await expect(panel.getByText('2 de 3 pilas identificadas')).toBeVisible();
 await expect(save).toBeDisabled();
 // Piles of another day cannot be taken.
 await panel.getByLabel('Número de pila').fill('469');
 await expect(panel.getByRole('button',{name:'Agregar pila'})).toBeDisabled();
 // A pile of another front keeps the total but not the fronts of the reports.
 await panel.getByLabel('Número de pila').fill('470');await panel.getByRole('button',{name:'Agregar pila'}).click();
 await panel.getByLabel('Paladas pila 470').fill('6');await panel.getByLabel('Longitud m pila 470').fill('4.5');
 await expect(panel.getByRole('alert')).toContainText('S3: faltan 1 pilas');
 await expect(save).toBeDisabled();
 await panel.getByRole('button',{name:'Quitar pila 470'}).click();
 await panel.getByLabel('Número de pila').fill('468');await panel.getByRole('button',{name:'Agregar pila'}).click();
 await panel.getByLabel('Paladas pila 468').fill('6');await panel.getByLabel('Longitud m pila 468').fill('4.5');
 // Without a bucket of its own, a new pile uses the bucket configured for the work (0,5 m³).
 await expect(panel.getByLabel('Volumen m³ pila 468')).toHaveValue('3');
 await save.click();
 await expect(panel).toBeHidden();
 expect(edits[0].datos.pilas.map(p=>p.element_id)).toEqual(['p465','p466','p468']);
 expect(edits[0].datos.pilas[2]).toEqual({element_id:'p468',terminada:true,paladas:'6',volumen:3,longitud:'4.5'});
});
