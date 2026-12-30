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
test('un equipo compartido pendiente se confirma en la obra desde el aviso',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html?compartido');
 await expect(page.getByText('Equipos compartidos · pendientes de elegir obra (1)')).toBeVisible();
 await page.getByRole('button',{name:'Confirmar en esta obra',exact:true}).click();
 await page.getByLabel('Motivo / respaldo').fill('Trabajó en esta obra');
 await page.getByRole('button',{name:'Guardar decisión',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Decisión guardada');
 expect(await page.evaluate(()=>window.saves.at(-1))).toMatchObject({equipo_id:65,obra_id:98,fecha:'2026-11-20',tipo:'confirmar',monto:120000});
});
