import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:process.env.PW_CHANNEL||undefined});
try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/compliance-assignment.html');
 // Asignar a todo un rol de una vez: 3 supervisores, uno ya tiene el formulario.
 await page.getByLabel('Filtrar por rol').selectOption('Supervisor');
 await page.getByLabel('Seleccionar los 3 de esta lista').check();
 await page.getByText('3 personas seleccionadas',{exact:true}).waitFor();
 await page.getByLabel('Formulario exigido').selectOption('9');
 await page.getByLabel('Rige desde (opcional)').fill('2026-12-22');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/asignar-por-rol.png`});
 await page.getByRole('button',{name:'Asignar a 3 personas'}).click();
 await page.getByText('Se crearon 2 asignaciones exitosamente. 1 ya la tenía y no se repitió.',{exact:true}).waitFor();
 let writes=await page.evaluate(()=>window.writes);
 assert.deepEqual(writes[0].rows.map(row=>[row.usuario_id,row.vigente_desde,row.frecuencia]),[[40,'2026-12-22','Diario'],[41,'2026-12-22','Diario']]);
 // Filtrar por obra incluye a quien tiene todas las obras.
 await page.getByLabel('Filtrar por rol').selectOption('');
 await page.getByLabel('Filtrar por obra').selectOption('Puente Sur');
 await page.getByText('Seleccionar los 3 de esta lista').waitFor();
 // Pausar por licencia y reanudar una pausa existente.
 await page.getByRole('button',{name:'Pausar Inspección de terreno de Luis Rojas'}).click();
 const dialog=page.getByRole('dialog',{name:'Pausar asignación'});
 await dialog.getByLabel('Desde').fill('2026-12-22');await dialog.getByLabel('Hasta (opcional)').fill('2027-01-05');await dialog.getByLabel('Motivo (opcional)').fill('Licencia médica');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/pausar-asignacion.png`});
 await dialog.getByRole('button',{name:'Guardar pausa'}).click();
 await page.getByText('Pausa guardada exitosamente.',{exact:true}).waitFor();
 await page.getByText('En pausa',{exact:false}).first().waitFor();
 await page.getByRole('button',{name:'Cambiar la pausa de Charla diaria de 5 minutos de Ana Soto'}).click();
 await page.getByRole('button',{name:'Reanudar ahora'}).click();
 await page.getByText('Asignación reanudada exitosamente.',{exact:true}).waitFor();
 writes=await page.evaluate(()=>window.writes);
 assert.deepEqual(writes[1],{table:'prevencion_cumplimiento_asignaciones',op:'update',values:{pausa_desde:'2026-12-22',pausa_hasta:'2027-01-05',pausa_motivo:'Licencia médica'},id:2});
 assert.deepEqual(writes[2].values,{pausa_desde:null,pausa_hasta:null,pausa_motivo:null});
 console.log('PASS: asignación por rol u obra sin duplicar, fechas de vigencia, pausa y reanudación');
}finally {await browser.close();}
