import {test,expect} from '@playwright/test';
test('reactivación visible, cancelación, error y seis cargos independientes',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html');
 await page.getByText('Control de costos de maquinaria · confirmar, no uso y retiro',{exact:true}).click();
 await page.getByRole('button',{name:'Reactivar cargo',exact:true}).first().click();
 const modal=page.getByRole('dialog',{name:'Reactivar cargo',exact:true});
 await expect(modal).toBeVisible();
 await expect(modal.getByText('Fecha del cargo: 2026-11-27')).toBeVisible();
 await expect(modal.locator('input[type=date]')).toHaveCount(0);
 await modal.getByRole('button',{name:'Cancelar',exact:true}).click();
 expect(await page.evaluate(()=>window.saves)).toEqual([]);
 await page.getByRole('button',{name:'Reactivar cargo',exact:true}).first().click();
 await page.evaluate(()=>window.failSave=true);
 await modal.getByRole('button',{name:'Confirmar reactivación'}).click();
 await expect(modal.getByRole('alert')).toHaveText('No se pudo guardar');
 await page.evaluate(()=>{window.failSave=false;window.saves=[];});
 for(const id of [65,66,67,68,69,150]){
  if(id!==65)await page.getByRole('button',{name:'Reactivar cargo',exact:true}).first().click();
  await modal.getByRole('button',{name:'Confirmar reactivación'}).click();
  await expect(modal).toHaveCount(0);
  expect(await page.evaluate(()=>window.saves.at(-1))).toMatchObject({equipo_id:id,obra_id:98,fecha:'2026-11-27',tipo:'restablecer',monto:null});
 }
 await expect(page.getByRole('button',{name:'Reactivar cargo',exact:true})).toHaveCount(0);
});
test('solo lectura no permite reactivar',async({page})=>{
 await page.goto('/e2e/fixtures/reactivate-charge.html?readonly');
 await page.getByText('Control de costos de maquinaria · confirmar, no uso y retiro',{exact:true}).click();
 await expect(page.getByRole('button',{name:'Reactivar cargo',exact:true})).toHaveCount(0);
});
