import { test, expect } from '@playwright/test';

const open = async (page, query = '') => {
  await page.route('https://**/*', route => route.abort());
  await page.goto(`/e2e/fixtures/prevention-history.html${query}`);
  await page.getByText('Registro de Inspecciones (3)', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Historial de Inspecciones Enviadas (3)' })).toBeVisible();
};

test('el historial marca las alertas, se filtra y ya no ofrece vaciarlo completo', async ({ page }) => {
  await open(page);
  await expect(page.getByText('Vaciar Historial')).toHaveCount(0);
  const rows = page.locator('tbody tr');
  const alert = page.getByRole('img', { name: /Alerta/ });
  await expect(alert).toHaveCount(1);
  await expect(rows.filter({ has: alert })).toContainText('Lista hincadora');
  // El cálculo de alertas no descarga registros completos.
  const calls = await page.evaluate(() => window.calls.filter(c => c.table === 'prevencion_respuestas').map(c => c.fields));
  expect(calls.some(fields => fields.includes('*') || /(^|,)respuestas(,|$)/.test(fields))).toBe(false);

  await page.getByRole('searchbox', { name: 'Buscar inspecciones' }).fill('saldias talcahuano');
  await expect(rows).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Historial de Inspecciones Enviadas (1 de 3)' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar inspecciones' }).fill('no existe');
  await expect(page.getByText('Ninguna inspección coincide con la búsqueda o los filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(rows).toHaveCount(3);

  await page.getByLabel('Proyecto / Faena').selectOption('IP- MTV LIBERTAD');
  await expect(rows).toHaveCount(2);
  await page.getByLabel('Formulario').selectOption({ label: 'Lista manipulador' });
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByLabel('Desde').fill('2026-12-17');
  await expect(rows).toHaveCount(2);
  await page.getByLabel('Hasta').fill('2026-12-17');
  await expect(rows).toHaveCount(1);
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByLabel(/Solo con alerta \(1\)/).check();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Lista hincadora');
});

test('eliminar un registro siempre pide confirmación', async ({ page }) => {
  await open(page);
  const rows = page.locator('tbody tr');
  await rows.first().getByRole('button', { name: 'Eliminar registro' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Lista hincadora');
  await expect(dialog).toContainText('no se puede deshacer');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await expect(rows).toHaveCount(3);
  expect(await page.evaluate(() => window.deleted)).toEqual([]);

  await rows.first().getByRole('button', { name: 'Eliminar registro' }).click();
  await dialog.getByRole('button', { name: 'Sí, eliminar' }).click();
  await expect(rows).toHaveCount(2);
  expect(await page.evaluate(() => window.deleted)).toEqual([3]);
});

test('sin permiso de eliminar no se ofrece el borrado', async ({ page }) => {
  await open(page, '?readonly');
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Eliminar registro' })).toHaveCount(0);
});

test('cada registro se descarga como PDF desde acciones', async ({ page }) => {
  await open(page);
  const download = page.waitForEvent('download');
  await page.locator('tbody tr').first().getByRole('button', { name: 'Descargar PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Lista_hincadora_2026-12-18.pdf');
  const stream = await file.createReadStream();
  const head = await new Promise(resolve => stream.once('data', chunk => resolve(chunk.subarray(0, 5).toString())));
  expect(head).toBe('%PDF-');
});

test('el detalle muestra las preguntas y deja las imágenes ocultas hasta pedirlas', async ({ page }) => {
  await open(page);
  await page.locator('tbody tr').first().getByRole('button', { name: 'Ver detalle completo' }).click();
  const detail = page.locator('.fixed').filter({ hasText: 'Detalle de Inspección #3' });
  await expect(detail).toContainText('Lista hincadora');
  await expect(detail).toContainText('Estado del equipo');
  await expect(detail).toContainText('Detener');
  await expect(detail.getByRole('img', { name: 'Respuesta marcada para notificar' })).toHaveCount(1);
  // La respuesta con alerta se destaca y se resume arriba.
  const summary = detail.getByRole('region', { name: 'Resumen de alertas' });
  await expect(summary).toContainText('1 respuesta genera alerta');
  await expect(summary).toContainText('Estado del equipo: Detener');
  await expect(detail.locator('[data-alerta]')).toHaveCount(1);
  await expect(detail.locator('[data-alerta]')).toContainText('Genera alerta');
  await expect(detail).toContainText('Observación');
  await expect(detail).toContainText('Sin novedades');
  // Ni códigos internos ni datos en bruto.
  await expect(detail).not.toContainText('Pregunta (');
  await expect(detail).not.toContainText('"data"');
  await expect(detail).not.toContainText('oculto');
  await expect(detail.locator('img')).toHaveCount(0);
  await detail.getByRole('button', { name: 'Ver imagen' }).click();
  await expect(detail.locator('img')).toHaveCount(1);
  await expect(detail.getByRole('button', { name: 'Ver firma' })).toBeVisible();
  await detail.getByRole('button', { name: 'Mostrar todas las imágenes (2)' }).click();
  await expect(detail.locator('img')).toHaveCount(2);
});

test('un registro sin alertas no muestra el resumen', async ({ page }) => {
  await open(page);
  await page.locator('tbody tr').nth(1).getByRole('button', { name: 'Ver detalle completo' }).click();
  const detail = page.locator('.fixed').filter({ hasText: 'Detalle de Inspección #2' });
  await expect(detail).toContainText('Operativo');
  await expect(detail.getByRole('region', { name: 'Resumen de alertas' })).toHaveCount(0);
  await expect(detail.locator('[data-alerta]')).toHaveCount(0);
});
