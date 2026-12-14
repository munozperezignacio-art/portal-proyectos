import { test, expect } from '@playwright/test';

test('el aviso aparece en la esquina, el éxito se cierra solo y el error espera al usuario', async ({ page }) => {
  await page.goto('/e2e/fixtures/corner-notice.html');
  await page.getByRole('button', { name: 'Guardar' }).click();
  const ok = page.getByRole('status');
  await expect(ok).toHaveText(/Registro guardado/);
  const viewport = page.viewportSize();
  const box = await ok.boundingBox();
  if (viewport.width >= 1024) {
    expect(box.y + box.height).toBeGreaterThan(viewport.height - 40);
    expect(box.x + box.width).toBeGreaterThan(viewport.width - 40);
  } else {
    // En pantallas angostas va arriba para no tapar los botones de guardar.
    expect(box.y).toBeLessThan(40);
  }
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  await page.getByRole('button', { name: 'Fallar' }).click();
  const error = page.getByRole('alert');
  await expect(error).toHaveText(/No fue posible eliminar/);
  await expect(ok).toBeHidden({ timeout: 8000 });
  await expect(error).toBeVisible();
  await error.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(error).toBeHidden();
});
