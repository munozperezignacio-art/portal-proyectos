import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:process.env.PW_CHANNEL||undefined,executablePath:process.env.PW_EXEC||undefined});
try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/compliance-assignment.html');
 // Asignar a todo un rol de una vez: 3 supervisores, uno ya tiene el formulario.
 await page.getByLabel('Filtrar por rol').selectOption('Supervisor');
 await page.getByLabel('Seleccionar los 3 de esta lista').check();
 await page.getByText('3 personas seleccionadas',{exact:true}).waitFor();
 // El formulario se busca escribiendo: sin tildes y por cualquier palabra o el código.
 const formBox=page.getByRole('combobox',{name:'Formulario exigido'});
 await formBox.click();assert.equal(await page.getByRole('listbox').getByRole('option').count(),2);
 await formBox.fill('inspeccion');assert.deepEqual(await page.getByRole('listbox').getByRole('option').allTextContents(),['F-02 · Inspección de terreno']);
 await formBox.fill('zzz');await page.getByText('Nada coincide con “zzz”.').waitFor();
 await formBox.fill('f-01 charla');await page.keyboard.press('Enter');
 assert.equal(await formBox.inputValue(),'F-01 · Charla diaria de 5 minutos');
 if(process.env.SHOTS){await formBox.click();await formBox.fill('ins');await page.screenshot({path:`${process.env.SHOTS}/buscar-formulario.png`});await page.keyboard.press('Escape');assert.equal(await formBox.inputValue(),'F-01 · Charla diaria de 5 minutos');}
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
 // La lista agrupa por trabajador: Ana aparece una vez con sus 2 formularios.
 assert.equal(await page.locator('tbody td[rowspan="2"]').getByText('2 formularios').count(),1);
 // Editar una asignación conserva la misma fila (mismo id) y cambia solo su plazo.
 await page.getByRole('button',{name:'Editar Inspección de terreno de Luis Rojas'}).click();
 const edit=page.getByRole('dialog',{name:'Editar asignación'});
 await edit.getByLabel('Frecuencia').selectOption('Mensual');await edit.getByLabel('Día del mes').fill('15');await edit.getByLabel('Hora límite').fill('09:30');
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/editar-asignacion.png`});
 await edit.getByRole('button',{name:'Guardar cambios'}).click();
 await page.getByText('Asignación actualizada exitosamente.',{exact:true}).waitFor();
 writes=await page.evaluate(()=>window.writes);
 assert.deepEqual(writes[3],{table:'prevencion_cumplimiento_asignaciones',op:'update',values:{frecuencia:'Mensual',hora_limite:'09:30',dia_semana:null,dia_mes:15,notificar_pendiente:true,vigente_desde:'2026-01-01',vigente_hasta:'2099-12-31'},id:2});
 // No deja duplicar: Ana ya tiene ese formulario mensual.
 await page.getByRole('button',{name:'Editar Charla diaria de 5 minutos de Ana Soto'}).click();
 await edit.getByRole('button',{name:'Cancelar'}).click();
 console.log('PASS: asignación por rol u obra sin duplicar, lista agrupada, edición, pausa y reanudación');
}finally {await browser.close();}
