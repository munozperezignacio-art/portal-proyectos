import {test,expect} from '@playwright/test';

const pdf=name=>({name,mimeType:'application/pdf',buffer:Buffer.from(name)});
const obr=page=>page.getByRole('row').filter({hasText:'PTS-OBR-001'}).first();
const open=async(page,query='')=>{
  await page.goto(`/e2e/fixtures/pts-versions.html${query}`);
  await page.getByText('Procedimientos (PTS)',{exact:true}).click();
  await expect(page.getByText('PTS-OBR-001')).toBeVisible();
};

test('editar un PTS cambia sus datos sin tocar versión ni documento',async({page})=>{
  await open(page);
  await obr(page).getByRole('button',{name:'Editar',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Editar PTS'})).toBeVisible();
  await expect(page.getByText('El documento se conserva')).toBeVisible();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await page.getByPlaceholder(/./).first().fill('Excavación manual');
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByRole('heading',{name:'Editar PTS'})).toHaveCount(0);
  await expect(page.getByText('Excavación manual')).toBeVisible();
  const row=await page.evaluate(()=>window.db.prevencion_procedimientos[0]);
  expect([row.nombre,row.version,row.archivo_nombre]).toEqual(['Excavación manual','v1.0','excavacion-v1.pdf']);
  expect(await page.evaluate(()=>window.db.pts_versiones.length)).toBe(0);
});

test('nueva versión exige documento y versión distinta, y deja la anterior en el historial',async({page})=>{
  const alerts=[];page.on('dialog',dialog=>{alerts.push(dialog.message());dialog.accept();});
  await open(page);
  await obr(page).getByRole('button',{name:'Historial'}).click();
  await expect(page.getByText('Sin versiones anteriores')).toBeVisible();
  await obr(page).getByRole('button',{name:'Nueva versión'}).click();
  await expect(page.getByRole('heading',{name:'Nueva versión de PTS'})).toBeVisible();
  const version=page.locator('input[value="v1.1"]');
  await expect(version).toHaveCount(1);
  await page.getByRole('button',{name:'Guardar nueva versión'}).click();
  await expect(page.getByRole('alert')).toContainText('adjunta el documento actualizado');
  await page.locator('input[type=file]').setInputFiles(pdf('excavacion-v2.pdf'));
  await expect(page.getByText('Archivo listo: excavacion-v2.pdf')).toBeVisible();
  await page.getByRole('button',{name:'Guardar nueva versión'}).click();
  await expect(page.getByRole('heading',{name:'Nueva versión de PTS'})).toHaveCount(0);
  const state=await page.evaluate(()=>({row:window.db.prevencion_procedimientos[0],history:window.db.pts_versiones}));
  expect([state.row.version,state.row.archivo_nombre]).toEqual(['v1.1','excavacion-v2.pdf']);
  expect(state.history.map(item=>[item.version,item.archivo_nombre])).toEqual([['v1.0','excavacion-v1.pdf']]);
  expect(state.row.archivo_base64).toMatch(/^storage:\/\/archivos-empresa\/PRUEBA\/procedimientos\/[0-9a-f-]{36}\.pdf$/);
  expect(await page.evaluate(()=>Object.keys(window.storedFiles).length)).toBe(1);

  await obr(page).getByRole('button',{name:'Historial'}).click();
  const old=page.getByRole('button',{name:'Versión v1.0 · excavacion-v1.pdf'});
  await expect(old).toBeVisible();
  const listed=await page.evaluate(()=>window.calls.filter(call=>call.table==='pts_versiones').at(-1).fields);
  expect(listed).not.toContain('archivo_base64');
  const download=page.waitForEvent('download');
  await old.click();
  expect((await download).suggestedFilename()).toBe('excavacion-v1.pdf');
});

test('si otra persona guardó antes, no se pisa su cambio',async({page})=>{
  const alerts=[];page.on('dialog',dialog=>{alerts.push(dialog.message());dialog.accept();});
  await open(page);
  await obr(page).getByRole('button',{name:'Editar',exact:true}).click();
  await page.evaluate(()=>{window.staleNext=true;});
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo guardar');
  await expect(page.getByRole('heading',{name:'Editar PTS'})).toBeVisible();
});

test('un usuario de solo lectura ve la biblioteca y el historial, sin editar',async({page})=>{
  await open(page,'?readonly');
  await expect(page.getByRole('button',{name:'Configuraciones'})).toHaveCount(0);
  await expect(obr(page).getByRole('button',{name:'Editar',exact:true})).toHaveCount(0);
  await expect(obr(page).getByRole('button',{name:'Nueva versión'})).toHaveCount(0);
  await expect(obr(page).getByRole('button',{name:'Eliminar'})).toBeDisabled();
  await expect(obr(page).getByRole('button',{name:'Historial'})).toBeEnabled();
});

test('pestañas por departamento: Todos y uno por departamento',async({page})=>{
  await open(page);
  await expect(page.getByRole('tab',{name:/Todos/})).toHaveAttribute('aria-selected','true');
  await expect(page.getByText('PTS-MAN-001')).toBeVisible();
  await page.getByRole('tab',{name:/Mantención/}).click();
  await expect(page.getByText('PTS-MAN-001')).toBeVisible();
  await expect(page.getByText('PTS-OBR-001')).toHaveCount(0);
  await page.getByRole('tab',{name:/Sin departamento/}).click();
  await expect(page.getByText('PTS-OBR-001')).toBeVisible();
  await expect(page.getByText('PTS-MAN-001')).toHaveCount(0);
  await expect(page.getByText('Armado de equipo Impact')).toHaveCount(0);
});

test('editar permite asignar departamento y avisa a los correos configurados',async({page})=>{
  await open(page);
  await obr(page).getByRole('button',{name:'Editar',exact:true}).click();
  await expect(page.getByText('Asignación de Obra')).toHaveCount(0);
  await page.getByLabel('Departamento',{exact:true}).selectOption({label:'Mantención'});
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByRole('heading',{name:'Editar PTS'})).toHaveCount(0);
  expect(await page.evaluate(()=>window.db.prevencion_procedimientos[0].departamento_id)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>window.mails.length)).toBe(1);
  const mail=await page.evaluate(()=>window.mails[0]);
  expect(mail.permissionKey).toBe('prevencion.registros.enviar');
  expect(mail.to.sort()).toEqual(['hse@prueba.cl','mantencion@prueba.cl']);
  expect(mail.subject).toContain('PTS-OBR-001');
  await page.getByRole('tab',{name:/Mantención/}).click();
  await expect(page.getByText('PTS-OBR-001')).toBeVisible();
});

test('configuraciones en pestañas: departamentos y correos que notifican a todos o a algunos',async({page})=>{
  await open(page);
  await page.getByRole('button',{name:'Configuraciones'}).click();
  await expect(page.getByRole('tab',{name:/Departamentos/,selected:true})).toBeVisible();
  await page.getByLabel('Nombre del nuevo departamento').fill('Operaciones');
  await page.getByRole('button',{name:'Crear departamento'}).click();
  await page.getByLabel('Nombre del nuevo departamento').fill('Calidad');
  await page.getByRole('button',{name:'Crear departamento'}).click();
  await expect.poll(()=>page.evaluate(()=>window.db.prevencion_departamentos.map(d=>d.nombre))).toEqual(['Mantención','Operaciones','Calidad']);

  await page.getByRole('tab',{name:/Correos de alerta/}).click();
  await expect(page.getByText('hse@prueba.cl',{exact:true})).toBeVisible();
  await page.getByLabel('Nuevo correo de alerta').fill('ops@prueba.cl');
  const nueva=page.locator('div').filter({has:page.getByLabel('Nuevo correo de alerta')}).last();
  await nueva.getByLabel('Solo algunos').check();
  await nueva.getByText('Operaciones').click();
  await nueva.getByText('Calidad').click();
  await page.getByRole('button',{name:'Agregar correo'}).click();
  await expect.poll(()=>page.evaluate(()=>window.db.prevencion_pts_alertas.find(a=>a.correo==='ops@prueba.cl'))).toMatchObject({todos:false,departamento_ids:[2,3]});
  await expect(page.getByText('Calidad, Operaciones',{exact:true})).toBeVisible();

  const hse=page.getByRole('listitem').filter({hasText:'hse@prueba.cl'});
  await hse.getByLabel('Solo algunos').check();
  await hse.getByText('Mantención').click();
  await expect.poll(()=>page.evaluate(()=>window.db.prevencion_pts_alertas[0])).toMatchObject({todos:false,departamento_ids:[1]});

  await page.getByRole('button',{name:'Cerrar configuraciones'}).click();
  await expect(page.getByRole('tab',{name:/Operaciones/})).toBeVisible();
});

test('el aviso respeta los departamentos elegidos por cada correo',async({page})=>{
  await open(page);
  await page.getByRole('row').filter({hasText:'PTS-MAN-001'}).getByRole('button',{name:'Editar',exact:true}).click();
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect.poll(()=>page.evaluate(()=>window.mails.length)).toBe(1);
  expect((await page.evaluate(()=>window.mails[0].to)).sort()).toEqual(['hse@prueba.cl','mantencion@prueba.cl']);
  await obr(page).getByRole('button',{name:'Editar',exact:true}).click();
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect.poll(()=>page.evaluate(()=>window.mails.length)).toBe(2);
  expect(await page.evaluate(()=>window.mails[1].to)).toEqual(['hse@prueba.cl']);
});

test('departamentos con áreas de obra: se eligen de la ficha y se guardan',async({page})=>{
  await open(page);
  await page.getByRole('button',{name:'Configuraciones'}).click();
  const mant=page.getByRole('listitem').filter({has:page.getByLabel('Agregar área a Mantención')});
  await expect(mant.getByRole('button',{name:'Quitar área Cimentaciones'})).toBeVisible();
  await mant.getByLabel('Agregar área a Mantención').fill('Control de erosión');
  await expect(mant.getByRole('button',{name:'Quitar área Control de erosión'})).toBeVisible();
  await mant.getByRole('button',{name:'Quitar área Cimentaciones'}).click();
  await mant.getByRole('button',{name:'Guardar'}).click();
  await expect.poll(()=>page.evaluate(()=>window.db.prevencion_departamentos[0].areas)).toEqual(['Control de erosión']);
  await expect(mant.getByRole('button',{name:'Guardar'})).toHaveCount(0);
});

test('sin columna de documento: se descarga la última versión desde las acciones',async({page})=>{
  await open(page);
  await expect(page.getByRole('columnheader',{name:'Documento'})).toHaveCount(0);
  await expect(page.getByText('excavacion-v1.pdf')).toHaveCount(0);
  const download=page.waitForEvent('download');
  await obr(page).getByRole('button',{name:'Descargar última versión'}).click();
  expect((await download).suggestedFilename()).toBe('excavacion-v1.pdf');
});

test('las acciones son íconos con leyenda al pasar el mouse',async({page,isMobile})=>{
  test.skip(isMobile,'Sin mouse en móvil');
  await open(page);
  const edit=obr(page).getByRole('button',{name:'Editar',exact:true});
  await edit.hover();
  await expect(edit.locator('span')).toHaveCSS('opacity','1');
});
