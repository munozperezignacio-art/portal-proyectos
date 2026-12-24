import {test,expect} from '@playwright/test';
test('personnel data loads only for the chosen work and fills the selected ficha data',async({page})=>{
  const works=[{_id:'1',_display:'Obra A',nombre:'Obra A',obra_id:1,centro_gestion_id:7},{_id:'2',_display:'Obra B',nombre:'Obra B',obra_id:2,centro_gestion_id:8}];
  const columns=[{key:'nombre',label:'Trabajador'},{key:'cargo',label:'Cargo'},{key:'fecha_ingreso_obra',label:'Fecha de ingreso a obra o centro de trabajo'}];
  const people={7:[{_id:'1:7',_display:'Ana Rojas · Jornal',nombre:'Ana Rojas',cargo:'Jornal',fecha_ingreso_obra:'05-03-2026',centro_gestion_id:7},{_id:'2:7',_display:'Luis Soto · Capataz',nombre:'Luis Soto',cargo:'Capataz',fecha_ingreso_obra:'12-08-2026',centro_gestion_id:7}],8:[{_id:'3:8',_display:'Pedro Díaz · Operador',nombre:'Pedro Díaz',cargo:'Operador',fecha_ingreso_obra:'01-10-2026',centro_gestion_id:8}]};
  const requested=[];let saved;
  await page.route('**/functions/v1/formulario-publico',route=>{
    const body=route.request().postDataJSON();
    if(body.action==='enviar'){saved=body;return route.fulfill({json:{id:1}});}
    if(body.action==='personal_centro'){requested.push(Number(body.centro_gestion_id));return route.fulfill({json:{catalogos:{worker:people[body.centro_gestion_id]||[]}}});}
    return route.fulfill({json:{form:{titulo:'Inducción de personal',campos:[{id:'work',type:'data_lookup',source:'works',selectorKey:'nombre',label:'Obra',required:true},{id:'worker',type:'data_lookup',source:'personnel',selectorKey:'nombre',autofillKeys:['cargo','fecha_ingreso_obra'],sourceColumns:columns,label:'Nombre del colaborador(a)',required:true}]},centros:[{id:7,obra_id:1,obra_nombre:'Obra A'},{id:8,obra_id:2,obra_nombre:'Obra B'}],catalogos:{work:works}}});
  });
  await page.goto('/?prevencion_form=test-personnel');
  const worker=page.getByRole('combobox',{name:'Nombre del colaborador(a)',exact:true});
  await expect(worker).toBeDisabled();
  await page.getByPlaceholder('Nombre del responsable').fill('Quien llena');
  await page.getByRole('combobox',{name:'Obra',exact:true}).fill('Obra A');
  await expect(worker.locator('option')).toHaveCount(3);
  await worker.selectOption('2:7');
  await expect(page.getByText('12-08-2026',{exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Obra',exact:true}).fill('Obra B');
  await expect(worker).toHaveValue('');
  await expect(worker.locator('option')).toHaveCount(2);
  await worker.selectOption('3:8');
  await expect(page.getByText('Fecha de ingreso a obra o centro de trabajo',{exact:true})).toBeVisible();
  if(process.env.PERSONNEL_SHOT)await page.screenshot({path:process.env.PERSONNEL_SHOT+'-'+test.info().project.name+'.png',fullPage:true});
  await page.getByRole('button',{name:'Enviar',exact:true}).click();
  await expect(page.getByText('¡Inspección Enviada con Éxito!')).toBeVisible();
  expect(requested).toEqual([7,8]);
  expect(saved.inspector).toBe('Quien llena');
  expect(saved.respuestas.worker).toEqual({_id:'3:8',_display:'Pedro Díaz · Operador',nombre:'Pedro Díaz',cargo:'Operador',fecha_ingreso_obra:'01-10-2026'});
  expect(saved.obra_id).toBe(2);
});
