import {test,expect} from '@playwright/test';
const fixture='/e2e/fixtures/machinery-report-delete.html';

test('administrator cancels then deletes exact report and sees refreshed list',async({page})=>{
  const requests=[];
  await page.route('**/rest/v1/maquinaria_uso_diario?**',route=>{
    requests.push(route.request());
    return route.fulfill({json:[{id:70}]});
  });
  await page.goto(fixture);
  const button=page.getByRole('button',{name:'Eliminar reporte LRB18 del 2026-11-25'});
  await expect(button).toBeVisible();
  page.once('dialog',dialog=>dialog.dismiss());
  await button.click();
  expect(requests).toHaveLength(0);
  page.once('dialog',dialog=>dialog.accept());
  await button.click();
  await expect(page.getByRole('status')).toHaveText('Reporte eliminado');
  expect(requests).toHaveLength(1);
  expect(requests[0].method()).toBe('DELETE');
  const url=new URL(requests[0].url());
  expect(url.searchParams.get('id')).toBe('eq.70');
  expect(url.searchParams.get('empresa')).toBe('eq.QA');
});

test('denied delete keeps report visible and shows error',async({page})=>{
  await page.route('**/rest/v1/maquinaria_uso_diario?**',route=>route.fulfill({json:[]}));
  await page.goto(fixture);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:/Eliminar reporte/}).click();
  await expect(page.getByRole('alert')).toContainText('No se eliminó el reporte');
  await expect(page.getByText('LRB18 · 25/11/2026 · 20 h · 516 L')).toBeVisible();
});

test('contract administrator and supervisor have no delete option',async({page})=>{
  for(const role of ['Administrador de Contratos','Supervisor']){
    await page.goto(`${fixture}?role=${encodeURIComponent(role)}`);
    await expect(page.getByText('LRB18 · 25/11/2026 · 20 h · 516 L')).toBeVisible();
    await expect(page.getByRole('button',{name:/Eliminar reporte/})).toHaveCount(0);
  }
});


test('explicit permission enables another role and can revoke administrator access',async({page})=>{
  await page.route('**/rest/v1/maquinaria_uso_diario?**',route=>route.fulfill({json:[{id:70}]}));
  await page.goto(`${fixture}?role=Supervisor&permission=true`);
  const button=page.getByRole('button',{name:/Eliminar reporte/});
  await expect(button).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());
  await button.click();
  await expect(page.getByRole('status')).toHaveText('Reporte eliminado');
  await page.goto(`${fixture}?permission=false`);
  await expect(page.getByText('LRB18 · 25/11/2026 · 20 h · 516 L')).toBeVisible();
  await expect(button).toHaveCount(0);
});
