import {test,expect} from '@playwright/test';
const open=async(page,params='')=>{await page.goto('/e2e/fixtures/machinery-permissions.html?'+params);await expect(page.getByText('SUBMÓDULOS DE MAQUINARIA Y EQUIPOS')).toBeVisible();};
test('rol Maquinarias crea equipo con su permiso y no con permiso de reservas',async({page})=>{
 await open(page);await page.getByText('Ver Inventario',{exact:true}).click();
 await page.getByRole('button',{name:/Nuevo equipo/i}).click();
 await page.getByPlaceholder('Ej: Excavadora sobre orugas').fill('Equipo prueba');
 await page.getByPlaceholder('ej: BBBB-99').fill('PRUEBA');
 await page.getByRole('button',{name:'Guardar Equipo',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>window.writes.filter(w=>w.table==='inventario_maquinaria'&&w.operation==='insert').length)).toBe(1);
 await open(page,'section=reservas');await page.getByText('Ver Inventario',{exact:true}).click();
 await expect(page.getByRole('button',{name:/Nuevo equipo/i})).toHaveCount(0);
});
test('solo lectura anuncia la restricción y no permite crear equipos',async({page})=>{
 await open(page,'preview=1');await expect(page.getByText('Vista de rol · Solo lectura')).toBeVisible();
 await page.getByText('Ver Inventario',{exact:true}).click();await expect(page.getByRole('button',{name:/Nuevo equipo/i})).toHaveCount(0);
 expect(await page.evaluate(()=>window.writes)).toEqual([]);
 await page.getByRole('button',{name:'Volver a mi rol'}).click();await expect(page.getByText('Vista de rol · Solo lectura')).toHaveCount(0);
});
for(const [section,label,button,placeholder] of [['fallas','Analizar Flota','Reportar falla','Descripción de la falla *'],['mantenimiento','Analizar Flota','Registrar mantención','Trabajo realizado *']]){
 test(`${section}: guarda con permiso propio, bloquea con permiso de inventario`,async({page})=>{
  await open(page,`section=${section}`);await page.getByText(label,{exact:true}).click();
  await page.getByRole('button',{name:button,exact:true}).click();await page.getByPlaceholder(placeholder).fill('Prueba local');
  await page.locator('input[type=date]').last().fill('2026-11-24');
  await page.getByRole('button',{name:section==='fallas'?'Registrar falla':'Guardar mantención',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>window.writes.length)).toBe(1);
  await open(page);await page.getByText(label,{exact:true}).click();await expect(page.getByRole('button',{name:button,exact:true})).toBeDisabled();
 });
}
test('uso registra la obra donde se usó según la fecha',async({page})=>{
 await open(page,'section=uso&assigned=1');await page.getByText('Registrar Horómetro',{exact:true}).click();
 await page.getByRole('button',{name:'Registrar Horómetro / Uso'}).click();
 const form=page.locator('form').last();
 await expect(form.getByText('Con la fecha se sugiere la obra asignada ese día.')).toBeVisible();
 await form.locator('input[type=date]').fill('2025-12-31');
 await expect(form.getByText(/no tenía obra asignada en esa fecha/)).toBeVisible();
 await expect(form.getByLabel('Obra o bodega donde se usó *')).toHaveValue('');
 await form.locator('input[type=date]').fill('2026-11-24');
 // The assigned work is suggested, but any work or the warehouse can be chosen.
 await expect(form.getByLabel('Obra o bodega donde se usó *')).toHaveValue('Obra de prueba');
 await expect(form.getByLabel('Obra o bodega donde se usó *').locator('option',{hasText:'Bodega / Sin asignar'})).toHaveCount(1);
 await form.locator('input[type=number]').nth(1).fill('102');
 await page.getByRole('combobox',{name:'Operador a cargo'}).selectOption('1');
 await form.locator('button[type=submit]').click();await page.getByRole('button',{name:'Confirmar fecha y enviar'}).click();
 await expect.poll(()=>page.evaluate(()=>window.writes.find(w=>w.table==='maquinaria_uso_diario'&&w.operation==='insert')?.payload?.[0]?.obra_nombre)).toBe('Obra de prueba');
});
test('uso se registra sin permiso de crear inventario',async({page})=>{
 await open(page,'section=uso');await page.getByText('Registrar Horómetro',{exact:true}).click();
 await page.getByRole('button',{name:'Registrar Horómetro / Uso'}).click();
 const form=page.locator('form').last();await form.locator('input[type=date]').fill('2026-11-24');await form.getByLabel('Obra o bodega donde se usó *').selectOption('Bodega / Sin asignar');await form.locator('input[type=number]').nth(1).fill('102');
 await page.getByRole('combobox',{name:'Operador a cargo'}).selectOption('1');
 await form.locator('button[type=submit]').click();await page.getByRole('button',{name:'Confirmar fecha y enviar'}).click();
 await expect.poll(()=>page.evaluate(()=>window.writes.some(w=>w.table==='maquinaria_uso_diario'&&w.operation==='insert'))).toBe(true);
 await open(page);await page.getByText('Registrar Horómetro',{exact:true}).click();await expect(page.getByRole('button',{name:'Registrar Horómetro / Uso'})).toBeDisabled();
});
test('inventario editar y eliminar son independientes de crear',async({page})=>{
 for(const action of ['editar','eliminar']){
  await open(page,`action=${action}`);await page.getByText('Ver Inventario',{exact:true}).click();
  await page.getByRole('button',{name:'Acciones TEST-01'}).first().click();
  if(action==='editar'){
   await page.getByRole('button',{name:'Editar equipo',exact:true}).click();await page.getByPlaceholder('Ej: Excavadora sobre orugas').fill('Actualizado');
   await page.getByRole('button',{name:'Guardar Equipo'}).click();
  }else{page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Eliminar equipo',exact:true}).click();}
  await expect.poll(()=>page.evaluate(()=>window.writes.length)).toBe(1);
 }
});
test('reservas usa su permiso de crear',async({page})=>{
 await open(page,'section=reservas');await page.getByText('Agenda Futura',{exact:true}).click();
 await page.getByRole('button',{name:'Nueva Reserva Futura'}).click();
 await page.getByPlaceholder('ej: Licitación Puente Chacao / Obra Futura Rancagua').fill('Reserva de prueba');
 await page.locator('form').last().locator('button[type=submit]').click();
 await expect.poll(()=>page.evaluate(()=>window.writes.some(w=>w.table==='maquinaria_reservas'))).toBe(true);
 await open(page);await page.getByText('Agenda Futura',{exact:true}).click();await expect(page.getByRole('button',{name:'Nueva Reserva Futura'})).toBeDisabled();
});
test('asignaciones usa editar asignaciones y no editar inventario',async({page})=>{
 await open(page,'section=asignaciones&action=editar');await page.getByText('Gestionar Asignación',{exact:true}).click();
 await page.getByRole('button',{name:'Asignar',exact:true}).first().click();
 const dialog=page.getByRole('dialog',{name:'Asignar equipos'});await dialog.locator('select').first().selectOption('Obra de prueba');
 await page.getByRole('button',{name:'Confirmar asignación'}).click();
 await expect.poll(()=>page.evaluate(()=>window.writes.some(w=>w.payload.obra_nombre==='Obra de prueba'))).toBe(true);
 await open(page,'action=editar');await page.getByText('Gestionar Asignación',{exact:true}).click();await expect(page.getByRole('button',{name:'Asignar',exact:true})).toHaveCount(0);
});
