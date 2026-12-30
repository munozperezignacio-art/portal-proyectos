import {test,expect} from '@playwright/test';

test('RRHH avisa las fichas con datos pendientes y lleva a completarlas',async({page})=>{
  await page.goto('/e2e/fixtures/worker-pending-data.html');
  const alert=page.getByRole('alert');
  await expect(alert).toContainText('Hay 2 fichas con datos pendientes');
  await expect(alert).toContainText('Tipo de contrato (1) · AFP (1)');
  await alert.getByRole('button',{name:'Revisar fichas'}).click();
  // Llega al listado filtrado: solo las fichas activas a las que les falta algo.
  await expect(page.getByRole('button',{name:'Ver ficha de Wilson Arriagada'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Ver ficha de Juan Pereira'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Ver ficha de Ana Rojas'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Falta: Tipo de contrato'})).toBeVisible();
  // La ficha se abre con el dato vacío, no con una AFP supuesta.
  await page.getByRole('button',{name:'Falta: AFP'}).click();
  const afp=page.locator('select').filter({has:page.locator('option[value="Habitat"]')});
  await expect(afp).toHaveValue('');
  await afp.selectOption('Capital');
  await page.getByRole('button',{name:/Guardar|Actualizar/}).last().click();
  await expect.poll(()=>page.evaluate(()=>window.updates.at(-1)?.afp)).toBe('Capital');
  await expect(page.getByText('1 ficha con datos pendientes')).toBeVisible();
  await page.getByRole('button',{name:'Ver todas las fichas'}).click();
  await expect(page.getByRole('button',{name:'Ver ficha de Ana Rojas'})).toBeVisible();
});
