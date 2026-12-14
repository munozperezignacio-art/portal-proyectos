import {test,expect} from '@playwright/test';

const pdf=name=>({name,mimeType:'application/pdf',buffer:Buffer.from(name)});
const open=async(page,query='')=>{
  await page.goto(`/e2e/fixtures/pts-versions.html${query}`);
  await page.getByText('Procedimientos (PTS)',{exact:true}).click();
  await expect(page.getByText('PTS-OBR-001')).toBeVisible();
};

test('editar un PTS cambia sus datos sin tocar versión ni documento',async({page})=>{
  await open(page);
  await page.getByRole('button',{name:'Editar',exact:true}).click();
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
  await page.getByRole('button',{name:'Historial'}).click();
  await expect(page.getByText('Sin versiones anteriores')).toBeVisible();
  await page.getByRole('button',{name:'Nueva versión'}).click();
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

  await page.getByRole('button',{name:'Historial'}).click();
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
  await page.getByRole('button',{name:'Editar',exact:true}).click();
  await page.evaluate(()=>{window.staleNext=true;});
  await page.getByRole('button',{name:'Guardar cambios'}).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo guardar');
  await expect(page.getByRole('heading',{name:'Editar PTS'})).toBeVisible();
});

test('un usuario de solo lectura ve la biblioteca y el historial, sin editar',async({page})=>{
  await open(page,'?readonly');
  await expect(page.getByRole('button',{name:'Editar',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Nueva versión'})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Eliminar'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Historial'})).toBeEnabled();
});
