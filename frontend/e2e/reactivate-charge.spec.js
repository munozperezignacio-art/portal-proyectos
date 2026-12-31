import {test,expect} from '@playwright/test';
test('reactivación visible, cancelación, error y seis cargos independientes',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html');
 await page.getByRole('tab',{name:/^No cargados/}).click();
 // Un solo renglón por fecha y motivo, con los seis equipos por su nombre.
 const list=page.getByRole('list',{name:'Días no cargados'});
 await expect(list.getByText('No realiza trabajos ese dia')).toHaveCount(1);
 await expect(list.getByRole('button',{name:/^Reactivar cargo /})).toHaveCount(6);
 await expect(list.getByRole('button',{name:'Reactivar cargo Excavadora EXC-65 2026-11-27',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/^Reactivar cargo /}).first().click();
 const modal=page.getByRole('dialog',{name:'Reactivar cargo',exact:true});
 await expect(modal).toBeVisible();
 await expect(modal).toContainText('Excavadora EXC-65 · Mercado Talcahuano');
 await expect(modal.getByText('Fecha del cargo: 2026-11-27')).toBeVisible();
 await expect(modal.locator('input[type=date]')).toHaveCount(0);
 await modal.getByRole('button',{name:'Cancelar',exact:true}).click();
 expect(await page.evaluate(()=>window.saves)).toEqual([]);
 await page.getByRole('button',{name:/^Reactivar cargo /}).first().click();
 await page.evaluate(()=>window.failSave=true);
 await modal.getByRole('button',{name:'Confirmar reactivación'}).click();
 await expect(modal.getByRole('alert')).toHaveText('No se pudo guardar');
 await page.evaluate(()=>{window.failSave=false;window.saves=[];});
 for(const id of [65,66,67,68,69,150]){
  if(id!==65)await page.getByRole('button',{name:/^Reactivar cargo /}).first().click();
  await modal.getByRole('button',{name:'Confirmar reactivación'}).click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(()=>window.saves.at(-1))).toMatchObject({equipo_id:id,obra_id:98,fecha:'2026-11-27',tipo:'restablecer',monto:null});
 }
 await expect(page.getByRole('button',{name:/^Reactivar cargo /})).toHaveCount(0);
});
test('solo lectura no permite reactivar',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html?readonly');
 await page.getByRole('tab',{name:/^No cargados/}).click();
 await expect(page.getByText('Excavadora EXC-65')).toBeVisible();
 await expect(page.getByRole('button',{name:/^Reactivar cargo /})).toHaveCount(0);
});
test('dar de baja un equipo desde un diálogo',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html');
 await page.evaluate(()=>{window.rpcCalls=[];});
 await page.getByRole('button',{name:'Dar de baja un equipo',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Dar de baja un equipo de esta obra'});
 const confirm=dialog.getByRole('button',{name:'Dar de baja en esta obra'});
 await expect(confirm).toBeDisabled();
 await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
 await expect(dialog).toHaveCount(0);
 await page.getByRole('button',{name:'Dar de baja un equipo',exact:true}).click();
 await dialog.getByRole('combobox').selectOption({label:'EXC-65 · Excavadora'});
 await confirm.click();
 await expect(dialog).toHaveCount(0);
 await expect(page.getByRole('status')).toContainText('Asignación cerrada en esta obra');
 expect(await page.evaluate(()=>window.rpcCalls.filter(c=>c.name==='baja_equipo_obra'))).toMatchObject([{name:'baja_equipo_obra',args:{p_empresa:'EMINSG',p_obra:98,p_periodo:1}}]);
});
test('los equipos compartidos pendientes se resuelven desde un botón, agrupados por equipo',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html?compartido');
 await expect(page.getByText('Confirmar en esta obra')).toHaveCount(0);
 await page.getByRole('button',{name:'Equipos compartidos por resolver 4',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Equipos compartidos por resolver'});
 await expect(dialog).toContainText('4 días de 2 equipos');
 const list=dialog.getByRole('list',{name:'Equipos compartidos'});
 await expect(list.getByText('Excavadora EXC-65',{exact:true})).toHaveCount(1);
 await expect(list).toContainText('3 días');
 await expect(list).toContainText('$360.000');
 // Se marcan varios equipos y días, y se cargan juntos a esta obra.
 await list.getByRole('button',{name:'Ver días Excavadora EXC-65',exact:true}).click();
 await list.getByLabel('Seleccionar Excavadora EXC-65 2026-11-18',{exact:true}).check();
 await list.getByLabel('Seleccionar Excavadora EXC-65 2026-11-19',{exact:true}).check();
 await list.getByLabel('Seleccionar Broca BRG-03',{exact:true}).check();
 const form=dialog.getByRole('form',{name:'Cargar selección'});
 await expect(form).toContainText('3 días marcados');
 await expect(form).toContainText('$272.292');
 // El panel de carga queda fijo abajo y no tapa la lista.
 const boxes=await dialog.evaluate(d=>{const r=x=>x.getBoundingClientRect();return {dialog:r(d).bottom,left:r(d).left,formLeft:r(d.querySelector('form')).left,form:r(d.querySelector('form')).bottom,formTop:r(d.querySelector('form')).top,list:r(d.querySelector('[data-shared-list]')).bottom};});
 // El panel es un recuadro dentro de los márgenes de la ventana, no de lado a lado.
 expect(boxes.dialog-boxes.form).toBeGreaterThan(12);
 expect(boxes.dialog-boxes.form).toBeLessThan(32);
 expect(boxes.formLeft-boxes.left).toBeGreaterThan(12);
 expect(boxes.list).toBeLessThanOrEqual(boxes.formTop+0.5);
 await expect(form.getByLabel('Cargar a').locator('option')).toHaveText(['Esta obra (Mercado Talcahuano)']);
 await form.getByLabel('Motivo / respaldo').fill('Trabajaron en esta obra');
 await form.getByRole('button',{name:'Cargar 3 días',exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Se cargaron 3 días a esta obra.');
 const bulk=await page.evaluate(()=>window.saves.at(-1));
 expect(bulk).toHaveLength(3);
 expect(bulk.find(d=>d.equipo_id===70)).toMatchObject({obra_id:98,tipo:'confirmar',monto:32292,fecha:'2026-11-20',motivo:'Trabajaron en esta obra'});
 expect(bulk.filter(d=>d.equipo_id===65).map(d=>d.fecha).sort()).toEqual(['2026-11-18','2026-11-19']);
 await expect(list.getByText('Broca BRG-03',{exact:true})).toHaveCount(0);
 // El día que queda se puede cargar a la otra obra donde está asignado, con su tarifa de allá.
 await dialog.getByLabel('Seleccionar todo').check();
 await expect(form).toContainText('1 día marcado');
 await form.getByLabel('Cargar a').selectOption({label:'Hospital Coronel'});
 await expect(form.getByLabel('Monto')).toHaveValue('100000');
 await form.getByLabel('Motivo / respaldo').fill('Estuvo en Coronel');
 await form.getByRole('button',{name:'Cargar 1 día',exact:true}).click();
 expect(await page.evaluate(()=>window.saves.at(-1))).toEqual([expect.objectContaining({equipo_id:65,fecha:'2026-11-20',obra_id:12,periodo_id:9,tipo:'confirmar',monto:100000})]);
 await expect(dialog).toHaveCount(0);
 await expect(page.getByRole('button',{name:/^Equipos compartidos por resolver/})).toHaveCount(0);
 await expect(page.getByRole('status')).toContainText('Se cargó 1 día a Hospital Coronel.');
});
test('costos de maquinaria dice qué período está rectificado con el cargo aprobado',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html');
 const note=page.getByRole('note',{name:'Cargos aprobados'});
 await expect(note).toContainText('Costo provisorio de equipos propios');
 await page.goto('/e2e/fixtures/reactivate-charge.html?aprobado');
 await expect(note).toContainText('01/11/2026 al 30/11/2026: $850.000 según el cargo aprobado');
 await expect(note).toContainText('El cálculo por asignación daba $1.500.000, con 3 días que el cargo no cobra y 1 día agregado por el cargo.');
 await note.screenshot({path:`tests/artifacts/approved-charge-note-${test.info().project.name}.png`});
});
