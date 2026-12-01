import {test,expect} from '@playwright/test';
test('busca usuario fuera de los primeros 100 registros y pagina sin duplicados',async({page})=>{
 await page.goto('/e2e/fixtures/fuel-audit.html');
 await expect(page.locator('tbody tr')).toHaveCount(100);
 await page.getByPlaceholder('Buscar acción, usuario, obra…').fill('Franco');
 await expect(page.locator('tbody tr').first()).toContainText('Franco Erices');
 await expect(page.locator('tbody tr')).toHaveCount(100);
 expect((await page.evaluate(()=>window.auditQueries.at(-1))).search).toContain('actor_nombre.ilike."%Franco%"');
 await page.getByRole('button',{name:'Siguiente',exact:true}).click();
 await expect(page.locator('tbody tr')).toHaveCount(4);
 await expect(page.getByRole('button',{name:'Siguiente',exact:true})).toBeDisabled();
 await page.getByPlaceholder('Buscar acción, usuario, obra…').fill('ferices');
 await expect(page.locator('tbody tr')).toHaveCount(100);
 await expect(page.getByText('Página 1 · máximo 100 movimientos')).toBeVisible();
 await page.getByTitle('Ver detalle').first().click();
 await expect(page.getByText('Metadatos técnicos no sensibles')).toBeVisible();
});
