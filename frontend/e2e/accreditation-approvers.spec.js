import { expect, test } from '@playwright/test';

test('aprobadores designados, pestañas por subcontratista y registro nuevo', async ({ page }) => {
  page.on('dialog', dialog => dialog.dismiss());
  await page.goto('/e2e/fixtures/accreditation-approvers.html');
  await page.getByText('Subcontratos (1)').click();

  // Ana no es aprobadora de Sub Demo (sólo Luis): ve los documentos pero no puede aprobar.
  await page.getByRole('button', { name: /Revisar, Aprobar o Rechazar/ }).first().click();
  await expect(page.getByText(/Aprobadores: Luis Revisor\. Puedes ver los documentos, pero no aprobarlos\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Aprobar$/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('.fixed.inset-0').getByRole('button', { name: '✕' }).first().click();

  // Editar: sólo pide Personal y suma a Ana como aprobadora.
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByLabel('Documentos de empresa').uncheck();
  await page.getByLabel('Equipos').uncheck();
  // La última pestaña no se puede quitar.
  await page.getByLabel('Personal').click();
  await expect(page.getByLabel('Personal')).toBeChecked();
  await page.getByRole('checkbox', { name: /Ana Jefa/ }).check();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  const edit = await page.evaluate(() => window.writes.find(w => w.table === 'acreditaciones_subcontratos' && w.op === 'update' && w.payload.secciones));
  expect(edit.payload.secciones).toEqual(['personal']);
  expect(edit.payload.aprobadores.sort()).toEqual([1, 2]);

  // Ahora sí puede aprobar.
  await page.getByRole('button', { name: /Revisar, Aprobar o Rechazar/ }).first().click();
  await expect(page.getByText(/Aprobadores: .*Ana Jefa.*\. Puedes aprobar o rechazar\./)).toBeVisible();
  await page.locator('.fixed.inset-0').getByRole('button', { name: /^\s*Aprobar\s*$/ }).first().click();
  await expect.poll(() => page.evaluate(() => window.db.acreditaciones_subcontratos[0].companyDocs.rut_empresa.status)).toBe('Aprobado');
});

test('registrar subcontratista con pestañas y aprobadores', async ({ page }) => {
  page.on('dialog', dialog => dialog.dismiss());
  await page.goto('/e2e/fixtures/accreditation-approvers.html');
  await page.getByText('Subcontratos (1)').click();
  await page.getByRole('button', { name: /Registrar|Nuevo Subcontrat|Agregar Subcontrat/ }).first().click();
  const modal = page.locator('form').filter({ has: page.getByText('Qué se le pide') });
  await modal.getByPlaceholder('ej: Subcontratos y Montajes SpA').fill('Montajes Nuevos');
  await modal.locator('input').nth(1).fill('77.777.777-7');
  await modal.locator('input[type=email]').fill('montajes@example.invalid');
  await modal.getByLabel('Equipos').uncheck();
  await modal.getByRole('searchbox', { name: 'Buscar aprobador' }).fill('luis');
  await expect(modal.getByRole('checkbox', { name: /Ana Jefa/ })).toHaveCount(0);
  await modal.getByRole('checkbox', { name: /Luis Revisor/ }).check();
  await modal.locator('button[type=submit]').click();
  const insert = await page.evaluate(() => window.writes.find(w => w.op === 'insert' && w.table === 'acreditaciones_subcontratos'));
  expect(insert.payload[0]).toMatchObject({ empresa_nombre: 'Montajes Nuevos', secciones: ['empresa', 'personal'], aprobadores: [2] });
});
