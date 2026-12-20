import {test,expect} from '@playwright/test';

const reads=page=>page.evaluate(()=>window.calls.filter(call=>call.name==='notificaciones-moviles'&&call.action==='read').length);

test.beforeEach(async({page})=>{
  await page.route('https://**/*',route=>route.abort());
  await page.goto('/e2e/fixtures/home-dashboard.html');
  await expect(page.getByRole('heading',{name:/Camila$/})).toBeVisible();
});

test('greets the user and lists pending notices by priority without a second inbox query',async({page})=>{
  const attention=page.getByRole('region',{name:'Requiere tu atención'});
  await expect(attention.getByRole('button',{name:/Ver los 4/})).toBeVisible();
  // Alta prioridad primero (más reciente arriba), después media; solo tres tarjetas.
  const notices=attention.locator('.grid > button');
  await expect(notices).toHaveCount(3);
  await expect(notices.nth(0)).toContainText('Acreditación vencida de Juan Pérez');
  await expect(notices.nth(1)).toContainText('Falla reportada en camión tolva');
  await expect(notices.nth(2)).toContainText('Checklist diario pendiente');
  expect(await page.evaluate(()=>window.calls.filter(call=>call.name==='notificaciones-moviles'&&call.action==='inbox').length)).toBe(1);

  // Contadores por módulo: solo avisos sin leer que requieren atención; la actividad no cuenta.
  const modules=page.getByRole('region',{name:'Módulos'});
  await expect(modules.getByRole('button',{name:/Gestión de Maquinaria/})).toContainText('2 avisos por atender');
  await expect(modules.getByRole('button',{name:/Mis solicitudes/})).toContainText('1 avisos por atender');
  await expect(modules.getByRole('button',{name:/Bodega e Inventario/})).not.toContainText('avisos por atender');
});

test('opening a pending notice marks it as read',async({page})=>{
  const attention=page.getByRole('region',{name:'Requiere tu atención'});
  await attention.getByRole('button',{name:/Acreditación vencida/}).click();
  await expect.poll(()=>reads(page)).toBe(1);
});

test('favorites get their own row and search narrows the modules',async({page})=>{
  await expect(page.getByRole('region',{name:'Tus favoritos'})).toHaveCount(0);
  await page.getByRole('region',{name:'Módulos'}).getByRole('button',{name:/Bodega e Inventario/}).getByTitle('Agregar a favoritos').click();
  const favorites=page.getByRole('region',{name:'Tus favoritos'});
  await expect(favorites.getByRole('button',{name:/Bodega e Inventario/})).toBeVisible();
  await expect(page.getByRole('region',{name:'Módulos'}).getByRole('button',{name:/Bodega e Inventario/})).toHaveCount(0);

  await page.getByRole('textbox',{name:'Buscar un módulo o una tarea'}).fill('acredit');
  await expect(page.getByRole('heading',{name:'Acreditaciones',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Bodega e Inventario',exact:true})).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Requiere tu atención'})).toHaveCount(0);
});

test('recently opened modules are offered to continue',async({page})=>{
  await expect(page.getByRole('region',{name:'Continuar donde quedaste'})).toHaveCount(0);
  await page.getByRole('region',{name:'Módulos'}).getByRole('button',{name:/Recursos Humanos/}).click();
  await expect(page.getByRole('heading',{name:/Camila$/})).toHaveCount(0);
  await page.goto('/e2e/fixtures/home-dashboard.html');
  await expect(page.getByRole('region',{name:'Continuar donde quedaste'}).getByRole('button',{name:/Recursos Humanos/})).toBeVisible();
});
