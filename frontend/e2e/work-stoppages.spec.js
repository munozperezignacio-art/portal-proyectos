import {test,expect} from '@playwright/test';

test('bitácora registra una paralización de unas horas con monto y plazo',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/e2e/fixtures/work-stoppages.html');
 await expect(page.getByText('5 paralizaciones · 38,5 h · $5.827.500 a cobrar · +2 días hábiles de plazo aprobados')).toBeVisible();
 await page.getByRole('button',{name:'Registrar paralización'}).click();
 const dialog=page.getByRole('dialog',{name:'Registrar paralización'});
 // Un solo tramo: desde (fecha y hora) hasta (fecha y hora). Ya no se elige entre horas y días.
 await expect(dialog.getByRole('button',{name:/Por horas|Por días/})).toHaveCount(0);
 await expect(dialog.getByLabel('Hora de inicio')).toHaveValue('08:00');
 await expect(dialog.getByLabel('Hora de término')).toHaveValue('18:00');
 await expect(dialog.getByText('9 horas de jornada paralizadas, equivalen a 1 día.')).toBeVisible();
 await dialog.getByLabel('Fecha de inicio').fill('2026-12-24');
 await expect(dialog.getByLabel('Fecha de término')).toHaveValue('2026-12-24');
 await dialog.getByLabel('Hora de término').fill('12:30');
 await expect(dialog.getByText('4,5 horas de jornada paralizadas, equivalen a 0,5 días.')).toBeVisible();
 await expect(dialog.getByText('Se calculan solas con la jornada de la obra (08:00 a 18:00, colación 13:00 a 14:00): no cuentan la colación, las horas fuera de jornada ni los días sin trabajo.')).toBeVisible();
 // La colación no se cuenta: de 12:00 a 15:00 son 2 horas.
 await dialog.getByLabel('Hora de inicio').fill('12:00');await dialog.getByLabel('Hora de término').fill('15:00');
 await expect(dialog.getByText('2 horas de jornada paralizadas, equivalen a 0,22 días.')).toBeVisible();
 await dialog.getByLabel('Hora de inicio').fill('20:00');await dialog.getByLabel('Hora de término').fill('22:00');
 await expect(dialog.getByText('Ese tramo queda fuera de la jornada de la obra: no hay horas de trabajo paralizadas.')).toBeVisible();
 await dialog.getByLabel('Hora de inicio').fill('08:00');await dialog.getByLabel('Hora de término').fill('12:30');
 // La letra de la ventana es de 14 px en los campos.
 expect(await dialog.getByLabel('Hora de inicio').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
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

test('un tramo de varios días cuenta solo la jornada de los días hábiles y lo no atribuible al mandante no se cobra',async({page})=>{
 await page.goto('/e2e/fixtures/work-stoppages.html');
 await page.getByRole('button',{name:'Registrar paralización'}).click();
 const dialog=page.getByRole('dialog',{name:'Registrar paralización'});
 await dialog.getByLabel('Fecha de inicio').fill('2026-12-24');
 await dialog.getByLabel('Hora de inicio').fill('15:00');
 await dialog.getByLabel('Fecha de término').fill('2026-12-28');
 await dialog.getByLabel('Hora de término').fill('12:00');
 // Jueves 24 desde las 15:00 (3 h) y lunes 28 hasta las 12:00 (4 h): el 25 es feriado y el fin de semana no cuenta.
 await expect(dialog.getByText('7 horas de jornada paralizadas en 2 días de trabajo, equivalen a 0,78 días.')).toBeVisible();
 await dialog.getByLabel('Responsable').selectOption('Clima / fuerza mayor');
 await expect(dialog.getByLabel('Se cobra al mandante')).not.toBeChecked();
 await dialog.getByRole('button',{name:'Guardar como registrada'}).click();
 const saved=await page.evaluate(()=>window.saved.at(-1).row);
 expect(saved).toMatchObject({modalidad:'dias',fecha:'2026-12-24',fecha_hasta:'2026-12-28',hora_desde:'15:00',hora_hasta:'12:00',horas:7,horas_jornada:9,se_cobra:false,monto_hora:0,estado:'Registrada'});
});

test('aprobar suma plazo y estadísticas muestra el término vigente sin permitir registrar',async({page})=>{
 await page.goto('/e2e/fixtures/work-stoppages.html');
 const stats=page.locator('#stats');
 await expect(stats.getByRole('heading',{name:'Término vigente 19/01/2027'})).toBeVisible();
 await expect(stats.getByText('Término programado 15/01/2027 + 2 días hábiles por paralizaciones aprobadas')).toBeVisible();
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
 await dialog.getByLabel('Fecha de inicio').fill('2026-12-14');
 await dialog.getByLabel('Fecha de término').fill('2026-12-15');
 await dialog.getByRole('button',{name:'Guardar y presentar al mandante'}).click();
 await expect(page.getByText('Paralización registrada en la Bitácora.')).toBeVisible();
 const saved=await page.evaluate(()=>window.stoppageSaves[0].data);
 expect(saved).toMatchObject({empresa:'TEST',obra_id:123,modalidad:'dias',horas:18,horas_jornada:9,se_cobra:true,monto_hora:185000,da_plazo:true,estado:'Presentada'});
 await expect(page.getByText('1 paralización · 18 h · $3.330.000 a cobrar · +0 días hábiles de plazo aprobados')).toBeVisible();
 // El filtro deja solo las paralizaciones en la línea de tiempo.
 await page.getByRole('button',{name:'⏸️ Paralizaciones'}).click();
 await expect(page.getByText('Falta entrega de terreno')).toBeVisible();
 // El término sale de la programación: no hay fecha que ingresar a mano ni un plazo inventado.
 await expect(page.getByText('Fecha de término proyectada')).toBeVisible();
 await expect(page.getByText(/Término programado: \d{2}\/\d{2}\/\d{4}\./)).toBeVisible();
 await expect(page.getByText('el término vigente es')).toHaveCount(0);
 await page.getByRole('button',{name:'Marcar aprobada'}).click();
 await expect(page.getByText('+2 días hábiles de plazo aprobados')).toBeVisible();
 const line=await page.getByText(/Término programado: .* el término vigente es/).textContent();
 const [,programado,vigente]=line.match(/Término programado: (\S+)\. Con las paralizaciones aprobadas, el término vigente es (\S+?)\./);
 const iso=d=>d.split('/').reverse().join('-');
 expect(iso(vigente)>iso(programado)).toBe(true);
 await page.getByRole('button',{name:'Ver indicadores en Estadísticas →'}).click();
 await expect(page.getByRole('heading',{name:`Término vigente ${vigente}`})).toBeVisible();
 await expect(page.getByText(`Término programado ${programado} + 2 días hábiles por paralizaciones aprobadas`)).toBeVisible();
 await expect(page.getByText('El término programado sale del cronograma')).toBeVisible();
 await expect(page.getByText('Última partida del cronograma')).toBeVisible();
 await expect(page.getByRole('button',{name:'Registrar paralización'})).toHaveCount(0);
 expect(errors).toEqual([]);
});
