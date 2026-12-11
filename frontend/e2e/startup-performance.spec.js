import {test,expect} from '@playwright/test';

const count=(page,name)=>page.evaluate(name=>window.calls.filter(call=>call.name===name).length,name);
const brandingCount=page=>page.evaluate(()=>window.calls.filter(call=>call.name==='config_empresa'&&call.columns.includes('logo_base64')).length);

test.beforeEach(async({page})=>{
  await page.clock.install();
  await page.route('https://**/*',route=>route.abort());
  await page.goto('/e2e/fixtures/startup-performance.html');
  await expect(page.getByRole('button',{name:'Abrir asistente OX'})).toBeVisible();
  await expect(page.getByTitle('Centro de notificaciones')).toBeVisible();
});

test('startup avoids unused work data, duplicate inboxes and closed assistant queries',async({page})=>{
  await expect.poll(()=>count(page,'notificaciones-moviles')).toBe(1);
  await expect.poll(()=>brandingCount(page)).toBe(1);
  expect(await count(page,'obras')).toBe(0);
  expect(await count(page,'ox_consultas_modulo')).toBe(0);
  await expect(page.getByTitle('Centro de notificaciones')).toHaveCount(1);

  const usersBefore=await count(page,'usuarios');
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect.poll(()=>count(page,'usuarios')).toBeGreaterThan(usersBefore);
  expect(await brandingCount(page)).toBe(1);
  expect(await count(page,'obras')).toBe(0);

  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('obraxis:permissions-updated',{detail:{empresa:'Prueba'}})));
  await expect.poll(()=>brandingCount(page)).toBe(2);

  // Changing layout leaves only one mounted notification center.
  await page.setViewportSize({width:1100,height:800});
  await expect(page.getByTitle('Centro de notificaciones')).toHaveCount(1);
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByTitle('Centro de notificaciones')).toHaveCount(1);
});

test('OX loads on demand, retains a draft and waits again after changing modules',async({page})=>{
  await page.getByRole('button',{name:'Abrir asistente OX'}).click();
  const prompt=page.locator('textarea');
  await expect(prompt).toBeVisible();
  await expect.poll(()=>count(page,'ox_consultas_modulo')).toBe(1);
  await prompt.fill('Consulta sin enviar');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Abrir asistente OX'}).click();
  await expect(prompt).toHaveValue('Consulta sin enviar');
  expect(await count(page,'ox_consultas_modulo')).toBe(1);
  await page.keyboard.press('Escape');

  await page.getByText('Proyectos y Obras Activas',{exact:true}).filter({visible:true}).last().click();
  await expect.poll(()=>count(page,'obras')).toBe(1);
  expect(await count(page,'ox_consultas_modulo')).toBe(1);
  await page.getByRole('button',{name:'Abrir asistente OX'}).click();
  await expect(prompt).toHaveValue('');
  await expect.poll(()=>count(page,'ox_consultas_modulo')).toBe(2);
});

test('notification polling runs every two minutes, pauses while hidden and refreshes on demand',async({page})=>{
  await expect.poll(()=>count(page,'notificaciones-moviles')).toBe(1);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(120000);
  expect(await count(page,'notificaciones-moviles')).toBe(1);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(()=>count(page,'notificaciones-moviles')).toBe(2);
  await page.clock.fastForward(60000);
  expect(await count(page,'notificaciones-moviles')).toBe(2);
  await page.clock.fastForward(60000);
  await expect.poll(()=>count(page,'notificaciones-moviles')).toBe(3);
  await page.getByTitle('Centro de notificaciones').click();
  await expect.poll(()=>count(page,'notificaciones-moviles')).toBe(4);
});
