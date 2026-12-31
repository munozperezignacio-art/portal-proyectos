import {test,expect} from '@playwright/test';
const fixture='/e2e/fixtures/machinery-usage-register.html';

const fields=[
  {id:'luces',label:'Luces y alarma de retroceso',type:'radio',options:['Bueno','Malo'],notifyAnswers:['Malo']},
  {id:'fugas',label:'Fugas de aceite',type:'radio',options:['Sin fugas','Con fugas'],notifyAnswers:['Con fugas']},
  {id:'comentario',label:'Comentario',type:'text'},
];
const form={id:5,titulo:'Checklist diario de maquinaria',empresa:'QA',campos:fields};
const checklists=[
  {id:31,formulario_id:5,checklist_equipo_id:'8',proyecto_nombre:'Edificio Costanera',inspector:'Juan Soto',created_at:'2026-12-29T11:00:00Z',identidad:{equipo_id:8,patente:'PIL-02',fecha:'2026-12-29'},prevencion_formularios:{id:5,titulo:form.titulo,empresa:'QA'}},
  {id:30,formulario_id:5,checklist_equipo_id:'7',proyecto_nombre:'Edificio Costanera',inspector:'Pedro Díaz',created_at:'2026-12-29T10:00:00Z',identidad:{equipo_id:7,patente:'EXC-01',fecha:'2026-12-29'},prevencion_formularios:{id:5,titulo:form.titulo,empresa:'QA'}},
  {id:29,formulario_id:5,checklist_equipo_id:'8',proyecto_nombre:'Edificio Costanera',inspector:'Juan Soto',created_at:'2026-12-22T11:00:00Z',identidad:{equipo_id:8,patente:'PIL-02',fecha:'2026-12-22'},prevencion_formularios:{id:5,titulo:form.titulo,empresa:'QA'}},
];
const answers={31:{luces:'Malo',fugas:'Con fugas',comentario:'Revisar'},30:{luces:'Bueno',fugas:'Sin fugas'},29:{luces:'Bueno',fugas:'Sin fugas'}};

async function mock(page){
  const seen=[];
  await page.route('**/rest/v1/prevencion_formularios?**',route=>route.fulfill({json:[{id:5,campos:fields}]}));
  await page.route('**/rest/v1/prevencion_respuestas?**',route=>{
    const url=new URL(route.request().url()),select=url.searchParams.get('select')||'';
    seen.push(url);
    if(select.startsWith('*'))return route.fulfill({json:{id:31,proyecto_nombre:'Edificio Costanera',respuestas:answers[31],firma_url:null,prevencion_formularios:form}});
    if(select.includes('k0:'))return route.fulfill({json:checklists.map(row=>({id:row.id,k0:answers[row.id].luces,k1:answers[row.id].fugas}))});
    return route.fulfill({json:checklists});
  });
  return seen;
}

test('los reportes se filtran por equipo y por fecha',async({page})=>{
  await mock(page);
  await page.goto(fixture);
  await expect(page.getByRole('tab',{name:'Reportes'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByRole('status')).toHaveText('4 registros');
  await page.getByLabel('Equipo').selectOption({label:'Pilotera LRB18 (PIL-02)'});
  await expect(page.getByRole('status')).toHaveText('2 de 4 registros');
  await page.getByLabel('Desde').fill('2026-12-25');
  await expect(page.getByRole('status')).toHaveText('1 de 4 registros');
  await expect(page.getByText('Acciones 70')).toBeVisible();
  await page.getByRole('button',{name:'Limpiar filtros'}).click();
  await expect(page.getByRole('status')).toHaveText('4 registros');
  await page.getByRole('button',{name:'Registrar Horómetro / Uso'}).click();
  await expect(page.getByRole('note')).toHaveText('Nuevo reporte');
});

test('la pestaña Checklists lista los registros y marca los que tienen observación',async({page})=>{
  const seen=await mock(page);
  await page.goto(fixture);
  expect(seen).toHaveLength(0);
  await page.getByRole('tab',{name:'Checklists'}).click();
  const list=page.getByRole('region',{name:'Checklists de maquinaria'});
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list.getByText('Tiene observación')).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('3 registros · 1 con observación');
  const first=new URL(seen[0]);
  expect(first.searchParams.get('checklist_equipo_id')).toBe('not.is.null');
  expect(first.searchParams.get('prevencion_formularios.empresa')).toBe('eq.QA');
  await expect(page.getByRole('button',{name:'Registrar Horómetro / Uso'})).toHaveCount(0);

  await page.getByRole('button',{name:'Ver observaciones'}).click();
  await expect(list.getByText('Luces y alarma de retroceso:')).toBeVisible();
  await expect(list.getByText('Con fugas')).toBeVisible();
  await expect(list.getByText('Revisar')).toHaveCount(0);

  await page.getByLabel('Solo con observación').check();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await page.getByLabel('Solo con observación').uncheck();
  await page.getByLabel('Equipo').selectOption({label:'Excavadora CAT 320 (EXC-01)'});
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByText('Tiene observación')).toHaveCount(0);
  await page.getByLabel('Equipo').selectOption('');
  await page.getByLabel('Hasta').fill('2026-12-25');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByText('22-12-2026')).toBeVisible();
});

test('sin permiso de formularios no aparece la pestaña ni se consultan checklists',async({page})=>{
  const seen=await mock(page);
  await page.goto(`${fixture}?checklists=false`);
  await expect(page.getByRole('status')).toHaveText('4 registros');
  await expect(page.getByRole('tab')).toHaveCount(0);
  expect(seen).toHaveLength(0);
});

test('sin permiso de descarga el checklist no ofrece PDF',async({page})=>{
  await mock(page);
  await page.goto(`${fixture}?download=false`);
  await page.getByRole('tab',{name:'Checklists'}).click();
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('button',{name:/Descargar PDF/})).toHaveCount(0);
});

test('dentro de una obra solo se piden sus checklists y el filtro usa los equipos de sus registros',async({page})=>{
  const seen=await mock(page);
  await page.goto(`${fixture}?work=${encodeURIComponent('Edificio Costanera')}`);
  await expect(page.getByRole('button',{name:'Registrar Horómetro / Uso'})).toHaveCount(0);
  await expect(page.getByRole('columnheader',{name:'Obra'})).toHaveCount(0);
  await expect(page.getByRole('columnheader',{name:'Observaciones'})).toBeVisible();
  await expect(page.getByText('Sonido correa')).toBeVisible();
  await page.getByLabel('Equipo').selectOption({label:'Pilotera LRB18 (PIL-02)'});
  await expect(page.getByRole('status')).toHaveText('2 de 4 registros');
  await page.getByRole('tab',{name:'Checklists'}).click();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  expect(new URL(seen[0]).searchParams.get('proyecto_nombre')).toBe('eq.Edificio Costanera');
  await expect(page.getByText('Tiene observación')).toHaveCount(1);
});
