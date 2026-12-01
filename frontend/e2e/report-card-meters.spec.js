import {test,expect} from '@playwright/test';
test('tarjeta muestra lecturas del reporte y horas sin cambiar descarga',async({page})=>{
 await page.goto('/e2e/fixtures/equipment-work-records.html');
 await page.getByRole('button',{name:'Ver historial de Obra A'}).click();
 await expect(page.getByText('Horómetro inicial',{exact:true})).toBeVisible();
 await expect(page.getByText('Horómetro final',{exact:true})).toBeVisible();
 await expect(page.getByText('Horas del día',{exact:true})).toBeVisible();
 const values=page.locator('dl dd');
 await expect(values).toHaveText(['100 h','101 h','1 h']);
 await expect(page.getByRole('button',{name:'Descargar PDF de Reporte 1'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
