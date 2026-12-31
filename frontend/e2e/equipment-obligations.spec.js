import {test,expect} from '@playwright/test';
const url='/e2e/fixtures/equipment-obligations.html';
test('obligaciones independientes, fechas y guardado del equipo',async({page})=>{
 await page.goto(url);
 await page.getByText('Ver Inventario',{exact:true}).click();
 await page.getByRole('button',{name:/nuevo equipo/i}).click();
 const section=page.getByRole('region',{name:'Obligaciones en obra'});
 await expect(section.getByLabel('Reporte obligatorio en obra')).not.toBeChecked();
 await expect(section.getByLabel('Checklist obligatorio en obra')).not.toBeChecked();
 await section.getByLabel('Reporte obligatorio en obra').check();
 await section.getByLabel('Exigir desde').fill('2026-11-24');
 await section.getByLabel('Checklist obligatorio en obra').check();
 await expect(section.getByRole('combobox',{name:/checklist/i})).toHaveCount(0);
 await expect(section.getByText(/automático|checklist vinculado|configuración del QR/i)).toHaveCount(0);
 await page.getByPlaceholder('Ej: Excavadora sobre orugas').fill('Excavadora');
 await expect(section.getByText('Lista de verificación excavadora',{exact:true})).toHaveCount(0);
 await page.getByPlaceholder('ej: BBBB-99').fill('TEST-99');
 if(test.info().project.name==='desktop-chromium')await page.setViewportSize({width:1100,height:1200});
 await section.scrollIntoViewIfNeeded();
 await section.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/obraxis-obligaciones-${test.info().project.name}.png`});
 await page.getByRole('button',{name:/guardar equipo|registrar equipo/i}).click();
 await expect.poll(()=>page.evaluate(()=>window.writes.find(w=>w.table==='inventario_maquinaria')?.payload?.[0]?.reporte_obligatorio)).toBe(true);
 const saved=await page.evaluate(()=>window.writes.find(w=>w.table==='inventario_maquinaria').payload[0]);
 expect(saved.checklist_obligatorio).toBe(true);expect(saved.obligaciones_desde).toBe('2026-11-24');expect(saved.checklist_formulario_id).toBeUndefined();
});
test('asociación de equipo muestra horómetro sin marcar obligaciones',async({page})=>{
 await page.goto(url);await page.getByText('Ver Inventario',{exact:true}).click();await page.getByRole('button',{name:/nuevo equipo/i}).click();
 const section=page.getByRole('region',{name:'Obligaciones en obra'});
 await section.getByLabel('Equipo principal asociado').selectOption('1');
 await expect(section.getByText(/Horómetro heredado:.*12.129/)).toBeVisible();
 await expect(section.getByLabel('Reporte obligatorio en obra')).not.toBeChecked();
 await expect(section.getByLabel('Checklist obligatorio en obra')).not.toBeChecked();
 if(test.info().project.name==='desktop-chromium')await page.setViewportSize({width:1100,height:1200});
 await section.scrollIntoViewIfNeeded();await section.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/obraxis-equipo-principal-${test.info().project.name}.png`});
});
test('supervisores derivados de Usuarios sin asignación duplicada en ficha',async({page})=>{
 await page.goto(url+'?view=project');await expect(page.getByText('supervisor@ejemplo.cl',{exact:true})).toBeVisible();
 const labels=['Administrador de contrato','Oficina técnica','Prevencionista'];
 const styles=[];
 for(const label of labels){const field=page.getByLabel(label,{exact:true});await expect(field).toBeVisible();styles.push(await field.getAttribute('class'));}
 expect(new Set(styles).size).toBe(1);
 await expect(page.getByRole('combobox',{name:'Supervisor responsable'})).toHaveCount(0);
 await expect(page.getByText('Se administra en Usuarios → Obras asignadas.')).toBeVisible();
 const responsible=page.locator('section').filter({has:page.getByRole('heading',{name:'Equipo responsable',exact:true})});
 await responsible.scrollIntoViewIfNeeded();await responsible.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/obraxis-supervisor-${test.info().project.name}.png`});
 await page.getByRole('button',{name:'Guardar ficha'}).click();
 expect(await page.evaluate(()=>window.writes[0].form.supervisor_usuario_id)).toBeUndefined();
 expect(await page.evaluate(()=>window.writes[0].form.admin_contrato)).toBe('Administrador de obra');
 expect(await page.evaluate(()=>window.writes[0].form.oficina_tecnica)).toBe('Oficina técnica');
 expect(await page.evaluate(()=>window.writes[0].form.prevencionista)).toBe('Prevencionista');
});
test('correo mantiene formato y muestra fechas y obras',async({page})=>{
 await page.goto(url+'?view=email');const mail=page.frameLocator('iframe');
 await expect(mail.getByText('Reportes y checklists pendientes',{exact:true})).toBeVisible();
 await expect(mail.getByText('2 equipos con pendientes en 2 obras')).toBeVisible();
 await page.locator('iframe').screenshot({path:`C:/Users/ignac/AppData/Local/Temp/obraxis-correo-pendientes-${test.info().project.name}.png`});
});

test('la ficha permite marcar al administrador como temporal cuando la base lo admite',async({page})=>{
 await page.goto(url+'?view=project');await expect(page.getByLabel('Administrador de contrato',{exact:true})).toBeVisible();
 await expect(page.getByRole('checkbox',{name:/Es temporal/})).toHaveCount(0);
 await page.goto(url+'?view=project&temporal');
 const box=page.getByRole('checkbox',{name:/Es temporal/});
 await expect(box).not.toBeChecked();await box.check();
 await page.getByRole('button',{name:'Guardar ficha'}).click();
 expect(await page.evaluate(()=>window.writes[0].form.admin_contrato_temporal)).toBe(true);
});
