import {expect, test} from '@playwright/test';

test('Cargo a obra se abre desde su tarjeta en Maquinaria y la flecha vuelve', async ({page}) => {
  await page.goto('/e2e/fixtures/machinery-work-charge.html');
  await page.getByRole('button', {name: /Cargo a obra/i}).click();
  await expect(page.getByRole('heading', {name: 'Cargo a Obra'})).toBeVisible();
  await expect(page.getByRole('region', {name: 'Cargo a obra'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Consultar'})).toBeVisible();
  await expect(page.getByText('Volver a Maquinaria')).toHaveCount(0);
});

test('Sin permiso de descarga la tarjeta de Cargo a obra queda bloqueada', async ({page}) => {
  await page.goto('/e2e/fixtures/machinery-work-charge.html?sinCargo');
  await expect(page.getByText('Asignación de equipos').first()).toBeVisible();
  const card = page.getByRole('button', {name: /Cargo a obra/i});
  await expect(card).toHaveAttribute('aria-disabled', 'true');
  await card.click({force: true});
  await expect(page.getByRole('region', {name: 'Cargo a obra'})).toHaveCount(0);
});
