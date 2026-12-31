import {test,expect} from '@playwright/test';
const consult=async(page,query='')=>{
  await page.goto(`/e2e/fixtures/equipment-work-charge.html${query}`);
  await page.getByRole('combobox',{name:'Obra',exact:true}).selectOption('999');
  await page.getByLabel('Desde',{exact:true}).fill('2026-11-01');
  await page.getByLabel('Hasta',{exact:true}).fill('2026-11-30');
  await page.getByRole('button',{name:'Consultar',exact:true}).click();
};
test('cargo a obra: define equipos sin reporte, decide solo lo necesario y emite',async({page})=>{
  await consult(page);
  // Paso 1: tres equipos asignados sin reporte; MV-01 ya viene enlazado por horómetro.
  const step1=page.getByRole('region',{name:'Equipos sin reporte'});
  await expect(step1.getByRole('heading')).toContainText('3 equipos y aditamentos');
  await expect(step1.getByLabel('Depende de MV-01',{exact:true})).toHaveValue('1');
  await expect(step1).toContainText('Ya estaba enlazado por horómetro');
  await expect(step1).toContainText('También asignado a OTRA OBRA');
  const emit=page.getByRole('button',{name:'Emitir y descargar Excel',exact:true});
  await expect(emit).toBeDisabled();
  await expect(page.locator('footer')).toContainText('Faltan 2 equipos sin reporte por definir');
  await page.screenshot({path:`tests/artifacts/work-charge-sin-reporte-${test.info().project.name}.png`,fullPage:true});
  await step1.getByLabel('Depende de BU-01',{exact:true}).selectOption('1');
  // Un arrendado no se cobra aquí, pero un aditamento propio sí puede depender de él.
  await expect(page.getByText('Arrendados fuera de este documento: MAN-01')).toBeVisible();
  await step1.getByLabel('Depende de ROT-12',{exact:true}).selectOption({label:'MAN-01 · Manipulador 10 M (arrendado)'});
  await page.getByRole('button',{name:'Guardar y continuar',exact:true}).click();
  const saved=await page.evaluate(()=>window.savedDependencies.map(r=>[r.equipo_id,r.modo,r.equipo_principal_id,r.obra_id]));
  expect(saved).toEqual([[4,'depende',1,999],[3,'depende',1,999],[5,'depende',2,999]]);
  // Paso 2: solo dos decisiones; la falla que no detuvo el equipo no aparece.
  const step2=page.getByRole('region',{name:'Por decidir'});
  await expect(step2.locator('ul').first().locator(':scope > li')).toHaveCount(3);
  await expect(step2).not.toContainText('Correas con sonido');
  await expect(step2).toContainText('Falla hidráulica');
  await page.screenshot({path:`tests/artifacts/work-charge-por-decidir-${test.info().project.name}.png`,fullPage:true});
  await expect(step2).not.toContainText('MAN-01');
  // BU-01 no tiene tarifa en CLP: se pide una sola vez para sus 3 días.
  await expect(step2).toContainText('una vez para los 3 días');
  await step2.getByLabel('Tarifa diaria BU-01',{exact:true}).fill('320975');
  await step2.getByRole('button',{name:'Aplicar',exact:true}).click();
  await expect(emit).toBeDisabled();
  // Días hábiles sin reporte de CZM-01: se sugiere no cobrarlos y se muestra el motivo conocido.
  await expect(step2).toContainText('2 días hábiles sin reporte · sugerencia: no cobrar');
  await expect(step2).toContainText('Marcado sin uso en Costos de la obra: Interferiado recuperado');
  await step2.getByRole('button',{name:'Aceptar días sin reporte CZM-01',exact:true}).click();
  await expect(step2).toContainText('No se cobra ninguno.');
  await expect(emit).toBeDisabled();
  // La falla pregunta cuánto cobrar: 50% a cobrar equivale a 50% de descuento.
  const charge=step2.getByRole('group',{name:'A cobrar CZM-01 2026-11-03'});
  await expect(charge.getByRole('button')).toHaveText(['100%','75%','50%','25%','0%','Otro']);
  await charge.getByRole('button',{name:'75%',exact:true}).click();
  await expect(step2).toContainText('$401.900');
  await charge.getByRole('button',{name:'50%',exact:true}).click();
  await expect(step2).toContainText('$267.933');
  // CZM-01: 3 días con uso, uno al 50%; MV-01 y BU-01 heredan esos 3 días y ese 50%; ROT-12 los 2 días del arrendado.
  const total=535867*2+267933+256780*2+128390+320975*2+160487+233436*2;
  await expect(page.locator('footer')).toContainText(`Total $${total.toLocaleString('es-CL')} · sin pendientes`);
  await expect(emit).toBeEnabled();
  // Paso 3: agrupado por equipo, con el detalle de cada día al abrirlo.
  await page.getByRole('button',{name:/Listos/}).click();
  const step3=page.getByRole('region',{name:'Listos'});
  // MV-01 y BU-01 dependen de CZM-01: no tienen fila propia. ROT-12 depende de un arrendado, que no tiene fila.
  await expect(step3.getByRole('article')).toHaveCount(2);
  await expect(step3).toContainText('Incluye MV-01 (3 días, $641.950) y BU-01 (3 días, $802.437), que dependen de este equipo.');
  await expect(step3).toContainText('Menos de 5 horas reportadas');
  await step3.getByRole('button',{name:'Ver días CZM-01',exact:true}).click();
  await expect(step3).toContainText('No detuvo el equipo: se carga completo');
  await expect(step3).toContainText('se cobra 50%');
  await expect(step3).toContainText('Reporte con 0 horas: sin cobro');
  await page.screenshot({path:`tests/artifacts/work-charge-listos-${test.info().project.name}.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const [download]=await Promise.all([page.waitForEvent('download'),emit.click()]);
  expect(download.suggestedFilename()).toMatch(/^Cargo_a_obra_.*2026-11-01_2026-11-30\.xlsx$/);
});
test('cargo a obra: con las dependencias guardadas no vuelve a preguntar',async({page})=>{
  const saved=JSON.stringify([{equipo_id:4,modo:'depende',equipo_principal_id:1},{equipo_id:5,modo:'habiles'}]);
  await consult(page,`?saved=${encodeURIComponent(saved)}`);
  await expect(page.getByRole('region',{name:'Por decidir'})).toBeVisible();
  await expect(page.getByRole('button',{name:/Sin reporte/})).toContainText('3 equipos');
  await page.getByRole('button',{name:/Sin reporte/}).click();
  await expect(page.getByLabel('Depende de BU-01',{exact:true})).toHaveValue('1');
  await expect(page.getByRole('group',{name:'Cobro de ROT-12'}).getByRole('button',{name:'Cobrar días hábiles',exact:true})).toHaveAttribute('aria-pressed','true');
});
test('cargo a obra: sin la tabla de dependencias sigue funcionando para el documento',async({page})=>{
  await consult(page,'?sinTabla=1');
  const step1=page.getByRole('region',{name:'Equipos sin reporte'});
  await expect(step1).toContainText('Vale para este documento.');
  await expect(page.getByText('Guardar estas dependencias para toda la obra')).toHaveCount(0);
  await step1.getByLabel('Depende de BU-01',{exact:true}).selectOption('1');
  await step1.getByLabel('Depende de ROT-12',{exact:true}).selectOption('none');
  await page.getByRole('button',{name:'Guardar y continuar',exact:true}).click();
  expect(await page.evaluate(()=>window.savedDependencies.length)).toBe(0);
  await expect(page.getByRole('region',{name:'Por decidir'})).toBeVisible();
});
test('cargo a obra: un día sin reporte se puede cobrar y lo heredan sus aditamentos',async({page})=>{
  const saved=JSON.stringify([{equipo_id:4,modo:'no_cobrar'},{equipo_id:5,modo:'no_cobrar'}]);
  await consult(page,`?saved=${encodeURIComponent(saved)}`);
  const step2=page.getByRole('region',{name:'Por decidir'});
  await step2.getByRole('group',{name:'Días sin reporte CZM-01'}).getByRole('button',{name:/9 nov/}).click();
  await step2.getByRole('button',{name:'Aceptar días sin reporte CZM-01',exact:true}).click();
  await expect(step2).toContainText('Se cobran: lun, 9 nov.');
  await step2.getByRole('group',{name:'A cobrar CZM-01 2026-11-03'}).getByRole('button',{name:'100%',exact:true}).click();
  // CZM-01: 3 días con uso más el lunes 9; MV-01 solo hereda los días dentro de su asignación (hasta el 6).
  const total=535867*4+256780*3;
  await expect(page.locator('footer')).toContainText(`Total $${total.toLocaleString('es-CL')} · sin pendientes`);
  // Ajustar un día pide el porcentaje a cobrar, no la tarifa, y vale también para el equipo que depende.
  await page.getByRole('button',{name:/Listos/}).click();
  const step3=page.getByRole('region',{name:'Listos'});
  await step3.getByRole('button',{name:'Ver días CZM-01',exact:true}).click();
  await step3.getByRole('button',{name:'Ajustar 1:2026-11-05',exact:true}).click();
  await expect(step3.getByLabel('Tarifa 1:2026-11-05')).toHaveCount(0);
  await expect(step3.getByRole('group',{name:'A cobrar 1:2026-11-05'}).getByRole('button')).toHaveText(['100%','75%','50%','25%','0%','Otro']);
  await step3.getByRole('group',{name:'A cobrar 1:2026-11-05'}).getByRole('button',{name:'50%',exact:true}).click();
  await expect(step3).toContainText('50% de $535.867 = $267.933 · vale también para MV-01');
  const adjusted=535867*3+267933+256780*2+128390;
  await expect(page.locator('footer')).toContainText(`Total $${adjusted.toLocaleString('es-CL')} · sin pendientes`);
});

test('cargo a obra: un día ya marcado sin uso se puede elegir y cobrar directo en la tarjeta',async({page})=>{
  const saved=JSON.stringify([{equipo_id:4,modo:'no_cobrar'},{equipo_id:5,modo:'no_cobrar'}]);
  await consult(page,`?saved=${encodeURIComponent(saved)}`);
  const step2=page.getByRole('region',{name:'Por decidir'});
  const group=step2.getByRole('group',{name:'Días sin reporte CZM-01'});
  await step2.getByRole('button',{name:'Aceptar días sin reporte CZM-01',exact:true}).click();
  // Ya revisado: los días siguen a la vista y se pueden marcar sin pasar por "Cambiar".
  await group.getByRole('button',{name:/6 nov/}).click();
  await expect(group.getByRole('button',{name:/6 nov/})).toHaveAttribute('aria-pressed','true');
  await expect(step2.getByRole('button',{name:'Aceptar días sin reporte CZM-01',exact:true})).toHaveText('Cobrar 1 día');
});
