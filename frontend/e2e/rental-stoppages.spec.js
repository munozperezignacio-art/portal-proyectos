import {test,expect} from '@playwright/test';
const url='/e2e/fixtures/rental-stoppages.html';
const writes=(page,operation)=>page.evaluate(op=>window.writes.filter(w=>w.table==='maquinaria_detenciones_arriendo'&&w.operation===op),operation);
const openSection=async page=>{
 await page.goto(url);
 await page.getByRole('button',{name:/Detenciones de arrendados/}).click();
 return page.getByRole('region',{name:'Detenciones de equipos arrendados'});
};

test('las detenciones de arrendados muestran horas, tarifa y monto a reclamar por proveedor',async({page})=>{
 const section=await openSection(page);
 await expect(section.getByRole('listitem')).toHaveCount(4);
 await expect(section.getByText('11 h',{exact:true})).toBeVisible();
 await expect(section.getByText('8,47 UF',{exact:true})).toBeVisible();
 await expect(section.getByText('1 sin horas anotadas')).toBeVisible();
 const first=section.getByRole('listitem').first();
 await expect(first).toContainText('25-12-2026 · Falla · IP- MTV LIBERTAD');
 await expect(first).toContainText('8 h detenido');
 await expect(first).toContainText('0,77 UF/hr');
 await expect(first).toContainText('Mínimo 180 h/mes');
 await expect(first).toContainText('Estimado: 6,16 UF');
 if(process.env.SHOT_DIR)await page.screenshot({path:`${process.env.SHOT_DIR}/detenciones-arrendados-${test.info().project.name}.png`,fullPage:true});
 await section.getByLabel('Proveedor').selectOption('SOFOSUR');
 await expect(section.getByRole('listitem')).toHaveCount(1);
 await expect(section.getByRole('listitem')).toContainText('Horas por anotar');
 await expect(section.getByRole('listitem')).toContainText('Estimado: por calcular');
 await section.getByLabel('Proveedor').selectOption('');
 await section.getByLabel(/^Estado/).selectOption('Presentada');
 await expect(section.getByRole('listitem')).toHaveCount(1);
});

test('negociar una detención guarda horas, estado y monto acordado',async({page})=>{
 const section=await openSection(page);
 await section.getByRole('button',{name:'Editar detención de TVZZ34 del 10-12-2026'}).click();
 const dialog=page.getByRole('dialog',{name:'Editar detención'});
 await expect(dialog.getByText('falta anotar horas o valor hora')).toBeVisible();
 await dialog.getByLabel('Horas detenido').fill('6');
 await expect(dialog.getByText('5,50 UF')).toBeVisible();
 await dialog.getByLabel('Estado de la negociación').selectOption('Aceptada');
 await dialog.getByRole('button',{name:'Guardar'}).click();
 await expect(dialog.getByRole('alert')).toContainText('monto acordado');
 await dialog.getByLabel('Monto acordado (UF)').fill('4,5');
 await dialog.getByLabel('Respuesta del proveedor o nota').fill('Nota de crédito en la factura de enero');
 if(process.env.SHOT_DIR)await page.screenshot({path:`${process.env.SHOT_DIR}/detenciones-negociar-${test.info().project.name}.png`});
 await dialog.getByRole('button',{name:'Guardar'}).click();
 await expect(section.getByRole('status')).toContainText('Detención actualizada');
 expect(await writes(page,'update')).toEqual([{table:'maquinaria_detenciones_arriendo',operation:'update',id:4,payload:{horas_detenido:6,valor_hora:0.9167,moneda:'UF',estado:'Aceptada',monto_acordado:4.5,resolucion_detalle:'Nota de crédito en la factura de enero',resuelto_por_nombre:'Jefe de Maquinaria'}}]);
 await expect(section.getByText('4,50 UF',{exact:true}).first()).toBeVisible();
});

test('registrar una detención manual toma la tarifa del equipo arrendado y se puede eliminar',async({page})=>{
 const section=await openSection(page);
 await section.getByRole('button',{name:'Registrar detención'}).click();
 const dialog=page.getByRole('dialog',{name:'Registrar detención'});
 // Solo se ofrecen equipos arrendados.
 await expect(dialog.getByLabel('Equipo arrendado *').locator('option')).toHaveText(['Seleccionar equipo','AC84645 · Manipulador 10 M','TVZZ34 · Manipulador 14 m']);
 await dialog.getByLabel('Equipo arrendado *').selectOption('148');
 await expect(dialog.getByLabel('Proveedor *')).toHaveValue('SK Rental');
 await expect(dialog.getByLabel('Valor hora')).toHaveValue('0.77');
 await dialog.getByLabel('Fecha *').fill('2026-12-28');
 await dialog.getByLabel('Motivo de la detención *').fill('Espera de repuesto del proveedor');
 await dialog.getByLabel('Horas detenido').fill('4');
 await dialog.getByRole('button',{name:'Guardar'}).click();
 await expect(section.getByRole('status')).toContainText('Detención registrada');
 const [saved]=await writes(page,'insert');
 expect(saved.payload).toEqual([{equipo_id:148,equipo_patente:'AC84645',equipo_tipo:'Manipulador 10 M',proveedor:'SK Rental',obra_nombre:'IP- MTV LIBERTAD',tarifa:0.77,unidad_tarifa:'UF/hr',tipo_condicion_minima:'horas_mes',cantidad_minima:180,valor_hora:0.77,moneda:'UF',horas_detenido:4,estado:'Pendiente',monto_acordado:null,resolucion_detalle:null,fecha:'2026-12-28',motivo:'Espera de repuesto del proveedor',empresa:'EMINSG',origen:'manual'}]);
 await expect(section.getByRole('listitem')).toHaveCount(5);
 await section.getByRole('button',{name:'Eliminar detención de AC84645 del 28-12-2026'}).click();
 expect(await writes(page,'delete')).toEqual([]);
 await section.getByRole('button',{name:'Confirmar eliminación'}).click();
 await expect(section.getByRole('listitem')).toHaveCount(4);
 expect((await writes(page,'delete')).length).toBe(1);
});

test('quien solo consulta ve las detenciones sin poder modificarlas',async({page})=>{
 await page.goto(`${url}?view=lectura`);
 await page.getByRole('button',{name:/Detenciones de arrendados/}).click();
 const section=page.getByRole('region',{name:'Detenciones de equipos arrendados'});
 await expect(section.getByRole('listitem')).toHaveCount(4);
 await expect(section.getByRole('button',{name:'Registrar detención'})).toHaveCount(0);
 await expect(section.getByRole('button',{name:/Editar detención/})).toHaveCount(0);
 await expect(section.getByRole('button',{name:'Descargar planilla'})).toBeEnabled();
});
