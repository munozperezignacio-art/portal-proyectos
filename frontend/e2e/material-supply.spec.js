import {test,expect} from '@playwright/test';

async function openForm(page,query='?supply') {
  await page.goto(`/e2e/fixtures/project-profile.html${query}`);
  await page.getByText('Control de Materiales',{exact:true}).click();
  await page.getByRole('button',{name:'Registrar Guía / Movimiento'}).click();
  await page.getByLabel('Fecha del ingreso / movimiento').fill('2026-12-18');
}

test('el ingreso selecciona el insumo de la especialidad y hereda su unidad fija',async({page})=>{
  await openForm(page);
  const unit=page.getByLabel('Unidad de medida');
  await unit.selectOption('KG');
  await page.getByLabel('Insumo de especialidad').selectOption('Grava');
  await expect(unit).toBeDisabled();
  await expect(unit).toHaveValue('M3');
  await page.getByLabel('Material específico').fill('Grava chancada 3/4');
  await page.getByLabel('Cantidad').fill('16');
  await page.getByRole('button',{name:'Registrar Movimiento'}).click();
  await expect(page.getByText(/Movimiento de material registrado con éxito/)).toBeVisible();
  const [save]=await page.evaluate(()=>window.materialSaves);
  expect(save.data[0]).toMatchObject({insumo:'Grava',unidad:'M3',material:'Grava chancada 3/4',cantidad:16,tipo_movimiento:'INGRESO'});
});

test('sin insumo el movimiento se registra como siempre',async({page})=>{
  await openForm(page);
  await page.getByLabel('Material / Insumo').fill('Cemento');
  await page.getByLabel('Cantidad').fill('30');
  await page.getByLabel('Unidad de medida').selectOption('SACO');
  await page.getByRole('button',{name:'Registrar Movimiento'}).click();
  await expect(page.getByText(/registrado con éxito/)).toBeVisible();
  const [save]=await page.evaluate(()=>window.materialSaves);
  expect(save.data[0]).toMatchObject({insumo:null,unidad:'SACO',material:'Cemento'});
});

test('una obra sin insumos no muestra el selector ni envía el campo',async({page})=>{
  await openForm(page,'');
  await expect(page.getByLabel('Insumo de especialidad')).toHaveCount(0);
  await page.getByLabel('Material / Insumo').fill('Cemento');
  await page.getByLabel('Cantidad').fill('30');
  await page.getByLabel('Unidad de medida').selectOption('SACO');
  await page.getByRole('button',{name:'Registrar Movimiento'}).click();
  await expect(page.getByText(/registrado con éxito/)).toBeVisible();
  const [save]=await page.evaluate(()=>window.materialSaves);
  expect('insumo' in save.data[0]).toBe(false);
});

test('si la base aún no tiene la columna, el aviso es claro',async({page})=>{
  await openForm(page);
  await page.evaluate(()=>{window.failMaterial={code:'PGRST204',message:"Could not find the 'insumo' column of 'inventario_materiales' in the schema cache"};});
  await page.getByLabel('Insumo de especialidad').selectOption('Grava');
  await page.getByLabel('Material específico').fill('Grava');
  await page.getByLabel('Cantidad').fill('16');
  await page.getByRole('button',{name:'Registrar Movimiento'}).click();
  await expect(page.getByText(/aún no está habilitado en la base de datos/)).toBeVisible();
});

test('Estadísticas compara lo ingresado por guías con lo colocado, por especialidad y al corte',async({page})=>{
  await page.goto('/e2e/fixtures/work-supply-statistics.html');
  await expect(page.getByText('Partida: Pilas de grava Ø0,8 m')).toBeVisible();
  const tile=label=>page.locator('p').filter({hasText:new RegExp(`^${label}$`)}).locator('xpath=..');
  await expect(tile('Ingresado por guías')).toContainText('106');
  await expect(tile('Ingresado por guías')).toContainText('7 guías');
  await expect(tile('Colocado en pilas')).toContainText('70,5');
  await expect(tile('Saldo teórico en obra')).toContainText('35,5');
  await expect(page.getByRole('img',{name:/106 m³ ingresados y 70,5 m³ colocados/})).toBeVisible();
  await page.getByRole('button',{name:'Ver tabla'}).click();
  await expect(page.getByRole('columnheader',{name:'Saldo m³'})).toBeVisible();
  await expect(page.getByRole('cell',{name:'Cemento'})).toHaveCount(0);
  await page.goto('/e2e/fixtures/work-supply-statistics.html?cutoff=2026-11-30');
  await expect(tile('Ingresado por guías')).toContainText('58');
  await expect(tile('Colocado en pilas')).toContainText('5 pilas');
});

test('una partida sin especialidad o sin insumo lo explica en vez de mostrar ceros',async({page})=>{
  await page.goto('/e2e/fixtures/work-supply-statistics.html?part=2');
  await expect(page.getByText('El alcance seleccionado no tiene una especialidad asociada.')).toBeVisible();
  await page.goto('/e2e/fixtures/work-supply-statistics.html?part=1&empty');
  await expect(page.getByText('Esta especialidad aún no tiene un insumo definido.')).toBeVisible();
});
