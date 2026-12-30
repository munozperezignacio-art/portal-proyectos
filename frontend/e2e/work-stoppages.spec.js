import {test,expect} from '@playwright/test';

test('bitácora registra una paralización por horas con monto y plazo',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/e2e/fixtures/work-stoppages.html');
 await expect(page.getByText('5 paralizaciones · 38,5 h · $5.827.500 a cobrar · +2 días hábiles de plazo aprobados')).toBeVisible();
 await page.getByRole('button',{name:'Registrar paralización'}).click();
 const dialog=page.getByRole('dialog',{name:'Registrar paralización'});
 await dialog.getByLabel('Fecha').fill('2026-12-24');
 await dialog.getByLabel('Desde').fill('08:00');
 await dialog.getByLabel('Hasta').fill('12:30');
 await expect(dialog.getByText('4,5 horas paralizadas, equivalen a 0,5 días de la jornada de la obra (9 h).')).toBeVisible();
 // La tarifa de la obra llega propuesta y el monto es horas por tarifa.
 await expect(dialog.getByLabel('Monto por hora')).toHaveValue('185000');
 await expect(dialog.getByText('$832.500')).toBeVisible();
 await expect(dialog.getByText('+0,5 días hábiles')).toBeVisible();
 await dialog.getByLabel('Alcance').selectOption('partida');
 await dialog.getByRole('button',{name:'Guardar y presentar al mandante'}).click();
 await expect(dialog.getByRole('alert')).toHaveText('Elige la partida paralizada.');
 await expect(dialog.getByLabel('Partida paralizada').locator('option')).toHaveText(['Elige la partida…','Pilotes','Vigas de coronación']);
 await dialog.getByLabel('Partida paralizada').selectOption('10');
 await dialog.getByRole('button',{name:'Guardar y presentar al mandante'}).click();
 await expect(page.getByRole('status')).toHaveText('Paralización registrada en la Bitácora.');
 const saved=await page.evaluate(()=>window.saved.at(-1));
 expect(saved.table).toBe('obra_paralizaciones');
 expect(saved.row).toMatchObject({empresa:'PRUEBA',obra_id:7,modalidad:'horas',fecha:'2026-12-24',fecha_hasta:'2026-12-24',hora_desde:'08:00',hora_hasta:'12:30',horas:4.5,horas_jornada:9,alcance:'partida',partida_id:10,alcance_detalle:'Pilotes',responsable:'Mandante',se_cobra:true,monto_hora:185000,moneda:'CLP',da_plazo:true,estado:'Presentada',origen:'web'});
 await expect(page.getByText('6 paralizaciones · 43 h · $6.660.000 a cobrar')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);
});

test('días completos cuentan solo días hábiles y lo no atribuible al mandante no se cobra',async({page})=>{
 await page.goto('/e2e/fixtures/work-stoppages.html');
 await page.getByRole('button',{name:'Registrar paralización'}).click();
 const dialog=page.getByRole('dialog',{name:'Registrar paralización'});
 await dialog.getByRole('button',{name:'Por días completos'}).click();
 await dialog.getByLabel('Desde').fill('2026-12-24');
 await dialog.getByLabel('Hasta').fill('2026-12-28');
 // Jueves 24 y lunes 28: el 25 es feriado y el fin de semana no cuenta.
 await expect(dialog.getByText('18 horas paralizadas, equivalen a 2 días de la jornada de la obra (9 h). Solo se cuentan días hábiles.')).toBeVisible();
 await dialog.getByLabel('Responsable').selectOption('Clima / fuerza mayor');
 await expect(dialog.getByLabel('Se cobra al mandante')).not.toBeChecked();
 await dialog.getByRole('button',{name:'Guardar como registrada'}).click();
 const saved=await page.evaluate(()=>window.saved.at(-1).row);
 expect(saved).toMatchObject({modalidad:'dias',fecha:'2026-12-24',fecha_hasta:'2026-12-28',hora_desde:null,hora_hasta:null,horas:18,horas_jornada:9,se_cobra:false,monto_hora:0,estado:'Registrada'});
});

test('aprobar suma plazo y estadísticas muestra el término vigente sin permitir registrar',async({page})=>{
 await page.goto('/e2e/fixtures/work-stoppages.html');
 const stats=page.locator('#stats');
 await expect(stats.getByRole('heading',{name:'Término vigente 19/01/2027'})).toBeVisible();
 await expect(stats.getByText('Término original 15/01/2027 + 2 días hábiles por paralizaciones aprobadas')).toBeVisible();
 await expect(stats.getByText('20/01/2027',{exact:true})).toBeVisible();
 await expect(stats.getByText('15/01/2027 → 19/01/2027')).toBeVisible();
 await expect(stats.getByRole('button',{name:/Registrar|Marcar aprobada|Editar/})).toHaveCount(0);
 const order=page.locator('#timeline > div').filter({hasText:'Orden de detención del mandante o ITO'});
 await order.getByRole('button',{name:'Marcar aprobada'}).click();
 await expect(order.getByText('Aprobó: Jefa de obra el 28/12/2026')).toBeVisible();
 // 2 + 0,44 + 1 = 3,44 días aprobados: la fecha corre tres días hábiles.
 await expect(stats.getByRole('heading',{name:'Término vigente 20/01/2027'})).toBeVisible();
 await expect(page.getByText('+3 días hábiles de plazo aprobados')).toBeVisible();
});

test('quien solo registra no puede aprobar ni tocar lo resuelto',async({page})=>{
 await page.goto('/e2e/fixtures/work-stoppages.html?rol=terreno');
 await expect(page.getByRole('button',{name:'Marcar aprobada'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Rechazar'})).toHaveCount(0);
 const approved=page.locator('#timeline > div').filter({hasText:'Falta entrega de terreno'});
 await expect(approved.getByRole('button')).toHaveCount(0);
 const registered=page.locator('#timeline > div').filter({hasText:'Falla de equipo'});
 await expect(registered.getByRole('button',{name:'Presentar al mandante'})).toBeVisible();
 await expect(registered.getByRole('button',{name:'Editar'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Tarifa de paralización/})).toBeDisabled();
});

test('en la obra: se registra en la Bitácora, aprobar mueve el término vigente y Estadísticas solo lo muestra',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.goto('/e2e/fixtures/project-profile.html?budget&dependent&stoppages');
 await page.getByText('Bitácora de Obra',{exact:true}).click();
 await expect(page.getByRole('button',{name:'Tarifa de paralización: $185.000 / hora'})).toBeVisible();
 await page.getByRole('button',{name:'Registrar paralización'}).click();
 const dialog=page.getByRole('dialog',{name:'Registrar paralización'});
 await dialog.getByRole('button',{name:'Por días completos'}).click();
 await dialog.getByLabel('Desde').fill('2026-12-14');
 await dialog.getByLabel('Hasta').fill('2026-12-15');
 await dialog.getByRole('button',{name:'Guardar y presentar al mandante'}).click();
 await expect(page.getByText('Paralización registrada en la Bitácora.')).toBeVisible();
 const saved=await page.evaluate(()=>window.stoppageSaves[0].data);
 expect(saved).toMatchObject({empresa:'TEST',obra_id:123,modalidad:'dias',horas:18,horas_jornada:9,se_cobra:true,monto_hora:185000,da_plazo:true,estado:'Presentada'});
 await expect(page.getByText('1 paralización · 18 h · $3.330.000 a cobrar · +0 días hábiles de plazo aprobados')).toBeVisible();
 // El filtro deja solo las paralizaciones en la línea de tiempo.
 await page.getByRole('button',{name:'⏸️ Paralizaciones'}).click();
 await expect(page.getByText('Falta entrega de terreno')).toBeVisible();
 await expect(page.getByText('Término vigente:')).toHaveCount(0);
 await page.getByRole('button',{name:'Marcar aprobada'}).click();
 await expect(page.getByText('+2 días hábiles de plazo aprobados')).toBeVisible();
 await expect(page.getByText('Término vigente: 19/01/2027.',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Ver indicadores en Estadísticas →'}).click();
 await expect(page.getByRole('heading',{name:'Término vigente 19/01/2027'})).toBeVisible();
 await expect(page.getByText('Término original 15/01/2027 + 2 días hábiles por paralizaciones aprobadas')).toBeVisible();
 await expect(page.getByRole('button',{name:'Registrar paralización'})).toHaveCount(0);
 expect(errors).toEqual([]);
});
