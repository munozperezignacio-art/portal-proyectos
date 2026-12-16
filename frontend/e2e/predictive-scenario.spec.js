import {test,expect} from '@playwright/test';
test('forecast and daily recovery targets survive missing cost inputs and future holiday calendar',async({page})=>{
 await page.goto('/e2e/fixtures/predictive-scenario.html');
 await expect(page.getByText(/^Término proyectado ·/)).toBeVisible();
 await expect(page.getByText('Sin base de plazo',{exact:true})).toHaveCount(0);
 await expect(page.getByText(/^Rango probable:/)).toBeVisible();
 await expect(page.getByText('Partida que manda el término')).toBeVisible();
 await expect(page.getByRole('heading',{name:'Detalle por partida'})).toBeVisible();
 await expect(page.getByRole('columnheader',{name:'Necesario / día'})).toHaveCount(1);
 await page.getByRole('button',{name:/^Proyectar a una fecha objetivo/}).click();
 await expect(page.getByRole('columnheader',{name:'Necesario / día'})).toHaveCount(2);
 await expect(page.getByRole('heading',{name:'Evolución del término proyectado'})).toBeVisible();
 await expect(page.getByText('0 meses calendario')).toHaveCount(0);
 await expect(page.getByText('Costo previsto al término',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
