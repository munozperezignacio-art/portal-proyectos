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
 // Varios días del mismo equipo se confirman juntos, cada uno con su monto.
 await list.getByRole('button',{name:'Confirmar en esta obra 3 días Excavadora EXC-65',exact:true}).click();
 await dialog.getByLabel('Motivo / respaldo').fill('Trabajó en esta obra');
 await dialog.getByRole('button',{name:'Guardar decisión',exact:true}).click();
 await expect(dialog.getByRole('status')).toContainText('Se confirmaron 3 días en esta obra.');
 const bulk=await page.evaluate(()=>window.saves.at(-1));
 expect(bulk).toHaveLength(3);
 expect(bulk[0]).toMatchObject({equipo_id:65,obra_id:98,tipo:'confirmar',monto:120000,motivo:'Trabajó en esta obra'});
 expect(bulk.map(d=>d.fecha).sort()).toEqual(['2026-11-18','2026-11-19','2026-11-20']);
 await expect(list.getByText('Excavadora EXC-65',{exact:true})).toHaveCount(0);
 // Un solo día permite ajustar el monto.
 await list.getByRole('button',{name:'Confirmar en esta obra 1 día Broca BRG-03',exact:true}).click();
 await dialog.getByLabel('Monto confirmado').fill('30000');
 await dialog.getByLabel('Motivo / respaldo').fill('Monto acordado');
 await dialog.getByRole('button',{name:'Guardar decisión',exact:true}).click();
 expect(await page.evaluate(()=>window.saves.at(-1))).toMatchObject({equipo_id:70,fecha:'2026-11-20',tipo:'confirmar',monto:30000});
 await expect(dialog).toHaveCount(0);
 await expect(page.getByRole('button',{name:/^Equipos compartidos por resolver/})).toHaveCount(0);
 await expect(page.getByRole('status')).toContainText('Decisión guardada');
});
