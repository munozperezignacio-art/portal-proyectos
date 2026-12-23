import {test,expect} from '@playwright/test';
const open=async(page,scenario='inbox')=>{await page.goto(`/e2e/fixtures/personnel-allocations.html?scenario=${scenario}`);await expect(page.getByRole('region',{name:'Pendientes por causa'})).toBeVisible();};

test('pending days are grouped by cause with amounts and no horizontal scroll',async({page})=>{
 await open(page);
 const inbox=page.getByRole('region',{name:'Pendientes por causa'});
 await expect(inbox.getByText('$55.000',{exact:true})).toBeVisible();
 await expect(inbox.getByText('$120.000',{exact:true})).toBeVisible();
 await expect(inbox.getByText('3 trabajadores',{exact:true})).toBeVisible();
 await expect(inbox.getByRole('button',{name:/3 días · 2 personas\s*Sin marcaje y sin regla/})).toHaveAttribute('aria-pressed','true');
 await expect(inbox.getByRole('button',{name:/1 día · 1 persona\s*Ficha incompleta/})).toBeVisible();
 await expect(inbox.getByRole('button',{name:/1 día · 1 persona\s*Marcó en varias obras/})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('selected workers are left without charge in one batch after confirming',async({page})=>{
 await open(page);
 const action=page.getByRole('button',{name:'Dejar sin cargo (3 días)',exact:true});
 await page.getByLabel('Seleccionar todos los trabajadores de esta causa').check();
 await action.click();
 await page.getByRole('button',{name:'Cancelar',exact:true}).click();
 expect(await page.evaluate(()=>window.noChargeCalls.length)).toBe(0);
 await action.click();
 await page.getByRole('button',{name:'Confirmar',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('3 días quedaron sin cargo');
 const calls=await page.evaluate(()=>window.noChargeCalls);
 expect(calls).toHaveLength(1);
 expect(calls[0].p_ids).toEqual([11,12,13]);
 expect(calls[0].p_motivo).toBe('Sin marcaje ni regla de respaldo');
 await expect(page.getByRole('button',{name:/Sin marcaje y sin regla/})).toHaveCount(0);
});

test('without the batch function it resolves day by day',async({page})=>{
 await open(page,'inbox-legacy');
 await page.getByLabel('Seleccionar Trabajador 1',{exact:true}).check();
 await page.getByRole('button',{name:'Dejar sin cargo (2 días)',exact:true}).click();
 await page.getByRole('button',{name:'Confirmar',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('2 días quedaron sin cargo');
 expect(await page.evaluate(()=>window.noChargeCalls.map(c=>c.name))).toEqual(['resolver_dias_sin_cargo','resolver_dia_sin_cargo','resolver_dia_sin_cargo']);
});

test('selected days can be charged to a center with the common reason',async({page})=>{
 await open(page);
 await page.getByLabel('Seleccionar Trabajador 1',{exact:true}).check();
 const charge=page.getByRole('button',{name:'Cargar al centro elegido',exact:true});
 await expect(charge).toBeDisabled();
 await page.getByLabel('Centro para los seleccionados').selectOption('20');
 await page.getByLabel('Motivo para los seleccionados').fill('Trabajó en Centro 2 sin marcar');
 await charge.click();
 await page.getByRole('button',{name:'Confirmar',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('2 cargos aprobados');
 const calls=await page.evaluate(()=>window.approvalCalls);
 expect(calls[0].p_decisiones.map(d=>[d.id,d.centro_id,d.comentario])).toEqual([[11,20,'Trabajó en Centro 2 sin marcar'],[12,20,'Trabajó en Centro 2 sin marcar']]);
});

test('incomplete files open the worker and day detail keeps the worker filter',async({page})=>{
 await open(page);
 await page.getByRole('button',{name:/Ficha incompleta/}).click();
 await page.getByRole('button',{name:'Completar ficha',exact:true}).click();
 expect(await page.evaluate(()=>window.openedWorkers)).toEqual([3]);
 await page.getByRole('button',{name:'Ver días',exact:true}).click();
 await expect(page.getByLabel('Trabajador',{exact:true})).toHaveValue('3');
 await expect(page.getByLabel('Seleccionar día 2000-01-05',{exact:true})).toBeVisible();
});

test('creating a backup rule carries the selected workers',async({page})=>{
 await open(page);
 await page.getByLabel('Seleccionar Trabajador 2',{exact:true}).check();
 await page.getByRole('button',{name:'Crear regla de respaldo',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Reglas de cargo sin asistencia'})).toBeVisible();
 await expect(page.getByText('Seleccionados',{exact:true}).locator('..')).toContainText('1');
});
