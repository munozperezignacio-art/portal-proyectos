import {test, expect} from '@playwright/test';

const obra = (page, query) => page.goto(`/e2e/fixtures/equipment-charge-review.html?${query}`);
const maquinaria = async (page, query) => {
  await page.goto(`/e2e/fixtures/equipment-work-charge.html?${query}`);
  await page.getByRole('button', {name: /Emitidos y borradores \(1\)/}).click();
  return page.getByRole('region', {name: 'Cargos emitidos'});
};

test('Maquinaria envía el cargo a la obra, queda bloqueado y lo reabre con motivo', async ({page}) => {
  const board = await maquinaria(page, 'cargo=sin_enviar');
  // El tablero parte en el mes del cargo.
  await expect(board).toContainText('Noviembre de 2026');
  await expect(board).toContainText('Sin enviar a la obra');
  await board.getByRole('button', {name: 'Enviar cargo 501', exact: true}).click();
  await expect(board).toContainText('Revisa: Olga Técnica');
  await expect(board).toContainText('Aprueba: Ana Administradora');
  await board.getByLabel('Mensaje para la obra (opcional)').fill('Cargo de noviembre.');
  await board.getByRole('button', {name: 'Confirmar envío cargo 501', exact: true}).click();
  await expect(board).toContainText('En Oficina Técnica');
  await expect(board).toContainText('Falta: Olga Técnica');
  // En la obra no se edita ni se elimina.
  await expect(board.getByRole('button', {name: 'Editar cargo 501', exact: true})).toHaveCount(0);
  await expect(board.getByRole('button', {name: 'Eliminar cargo 501', exact: true})).toHaveCount(0);
  await board.getByRole('button', {name: 'Reabrir cargo 501', exact: true}).click();
  const confirm = board.getByRole('button', {name: 'Confirmar reabrir cargo 501', exact: true});
  await expect(confirm).toBeDisabled();
  await board.getByLabel('Motivo').fill('Faltó un equipo');
  await confirm.click();
  await expect(board).toContainText('Sin enviar a la obra');
  await board.getByRole('button', {name: 'Historial cargo 501', exact: true}).click();
  await expect(board).toContainText('Reabrió');
  await expect(board).toContainText('Faltó un equipo');
  await page.screenshot({path: `tests/artifacts/charge-board-${test.info().project.name}.png`, fullPage: true});
});

test('Maquinaria responde los comentarios de la obra y reenvía', async ({page}) => {
  const board = await maquinaria(page, 'cargo=comentarios');
  await expect(board).toContainText('Con comentarios');
  await board.getByRole('button', {name: 'Enviar cargo 501', exact: true}).click();
  await board.getByLabel('Respuesta para la obra').fill('Corregido el día 3.');
  await board.getByRole('button', {name: 'Confirmar envío cargo 501', exact: true}).click();
  await expect(board).toContainText('En Oficina Técnica');
});

test('Oficina Técnica revisa el detalle y da su visto bueno', async ({page}) => {
  await obra(page, 'user=1&estado=revision');
  const list = page.getByRole('region', {name: 'Cargos de equipos', exact: true});
  await expect(list).toContainText('Te toca');
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  await expect(list).toContainText('CZM-01');
  await list.getByRole('button', {name: 'Ver días de CZM-01', exact: true}).click();
  await expect(list).toContainText('se cobra 50%');
  await expect(list).toContainText('Cargo de noviembre para su revisión.');
  await page.screenshot({path: `tests/artifacts/charge-review-${test.info().project.name}.png`, fullPage: true});
  await list.getByRole('button', {name: 'Dar visto bueno', exact: true}).click();
  await expect(page.getByText('Visto bueno registrado. El cargo pasó a aprobación.')).toBeVisible();
  await expect(list).toContainText('Con administrador');
  await expect(list).toContainText('Falta que actúe: Ana Administradora');
  await expect(list.getByRole('button', {name: 'Dar visto bueno', exact: true})).toHaveCount(0);
});

test('El administrador aprueba, o comenta y devuelve a Maquinaria', async ({page}) => {
  await obra(page, 'user=2&estado=aprobacion');
  const list = page.getByRole('region', {name: 'Cargos de equipos', exact: true});
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  const back = list.getByRole('button', {name: 'Comentar y devolver', exact: true});
  await expect(back).toBeDisabled();
  await list.getByLabel('Comentario para Maquinaria').fill('El día 3 no corresponde.');
  await back.click();
  await expect(page.getByText('Comentario enviado. El cargo volvió a Maquinaria.')).toBeVisible();
  await expect(list).toContainText('Devuelto a Maquinaria');
  await expect(list).toContainText('El día 3 no corresponde.');
  await obra(page, 'user=2&estado=aprobacion');
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  await list.getByRole('button', {name: 'Aprobar', exact: true}).click();
  await expect(page.getByText('Cargo aprobado.')).toBeVisible();
  await expect(list).toContainText('Aprobado');
});

test('Quien no está designado solo puede mirar', async ({page}) => {
  await obra(page, 'user=3&estado=revision&soloLectura');
  const list = page.getByRole('region', {name: 'Cargos de equipos', exact: true});
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  await expect(list).toContainText('Cargo del 01/11/2026 al 30/11/2026');
  await expect(list).toContainText('No estás designado para revisar los cargos de esta obra.');
  await expect(list.getByRole('button', {name: 'Dar visto bueno', exact: true})).toHaveCount(0);
  await expect(page.getByLabel('Agregar persona que aprueba')).toHaveCount(0);
});

test('Desde la obra se define quién revisa y aprueba, con ausencias y suplentes', async ({page}) => {
  await obra(page, 'user=2&estado=ninguno');
  const config = page.getByRole('region', {name: 'Quién revisa los cargos de equipos'});
  await expect(config).toContainText('Tomado de la ficha de la obra.');
  await expect(config.getByRole('list', {name: 'Personas del paso Revisa'})).toContainText('Olga Técnica');
  await expect(config.getByRole('list', {name: 'Personas del paso Aprueba'})).toContainText('Ana Administradora');
  // Se agrega un aprobador cuyo rol no tiene el permiso: se avisa que trabaría los cargos.
  await config.getByLabel('Agregar persona que aprueba').selectOption({label: 'Beto Bodega · Bodega'});
  await expect(config).toContainText('No podrá actuar: su rol no tiene permiso para aprobar.');
  await expect(config.getByRole('alert')).toContainText('Maquinaria no podrá enviar cargos');
  // Con un suplente que tiene la obra asignada se resuelve, aunque su rol tampoco tenga el permiso.
  await config.getByRole('button', {name: 'Ausencia de Beto Bodega en aprueba', exact: true}).click();
  await config.getByLabel('Suplente de Beto Bodega').selectOption({label: 'Carla Suplente · Bodega'});
  await expect(config).toContainText('suplente: Carla Suplente');
  await expect(config.getByRole('alert')).toHaveCount(0);
  // Un suplente sin la obra asignada no sirve.
  await config.getByLabel('Suplente de Beto Bodega').selectOption({label: 'Diego Externo · Administrador de obra'});
  await expect(config).toContainText('Su suplente no podrá actuar: no tiene esta obra asignada.');
  await config.getByLabel('Suplente de Beto Bodega').selectOption({label: 'Carla Suplente · Bodega'});
  await config.getByRole('button', {name: 'Guardar para esta obra', exact: true}).click();
  await expect(config).toContainText('Definido manualmente para esta obra.');
  const saved = await page.evaluate(() => window.tables.maquinaria_cargos_obra_flujo[0]);
  expect(saved.aprobadores).toEqual([2, 3]);
  expect(saved.ausencias).toEqual([{usuario_id: 3, paso: 'aprobadores', suplente_id: 4, desde: '', hasta: ''}]);
  await page.screenshot({path: `tests/artifacts/charge-flow-config-${test.info().project.name}.png`, fullPage: true});
  // Sin aprobadores no se puede enviar.
  await config.getByRole('button', {name: 'Quitar a Ana Administradora de aprueba', exact: true}).click();
  await config.getByRole('button', {name: 'Quitar a Beto Bodega de aprueba', exact: true}).click();
  await expect(config.getByRole('alert')).toContainText('Falta designar quién aprueba.');
  await config.getByRole('button', {name: 'Cancelar', exact: true}).click();
  await config.getByRole('button', {name: 'Volver a la ficha', exact: true}).click();
  await expect(config).toContainText('Tomado de la ficha de la obra.');
});

test('Una ausencia vale para un cargo que ya está en la obra, sin reabrirlo', async ({page}) => {
  // Deben aprobar Ana y Beto. Con el cargo ya en la obra, Beto sale de vacaciones sin suplente.
  await obra(page, 'user=2&estado=aprobacion&manual&conPermiso');
  const list = page.getByRole('region', {name: 'Cargos de equipos', exact: true}), config = page.getByRole('region', {name: 'Quién revisa los cargos de equipos'});
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  await expect(list).toContainText('Falta que actúe: Ana Administradora, Beto Bodega');
  await config.getByRole('button', {name: 'Ausencia de Beto Bodega en aprueba', exact: true}).click();
  await expect(config).toContainText('Vale también para los cargos que ya están en la obra.');
  await config.getByLabel('Hasta').fill('2099-01-15');
  await config.getByRole('button', {name: 'Guardar para esta obra', exact: true}).click();
  await expect(list).toContainText('Falta que actúe: Ana Administradora');
  await expect(list).toContainText('No se exige por ausencia: Beto Bodega.');
  await list.getByRole('button', {name: 'Aprobar', exact: true}).click();
  await expect(page.getByRole('status')).toContainText('Cargo aprobado.');
  expect(await page.evaluate(() => window.tables.maquinaria_cargos_obra[0].revision_estado)).toBe('aprobado');
});

test('Un suplente designado después de enviar aprueba por el titular', async ({page}) => {
  await obra(page, 'user=4&estado=aprobacion&manual&conPermiso');
  const list = page.getByRole('region', {name: 'Cargos de equipos', exact: true});
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  await expect(list).toContainText('No estás designado para aprobar los cargos de esta obra.');
  // Se designa a Carla como suplente de Beto con el cargo en curso.
  await obra(page, 'user=4&estado=aprobacion&manual&conPermiso&suplente');
  await expect(list).toContainText('Te toca');
  await list.getByRole('button', {name: 'Ver cargo 501', exact: true}).click();
  await expect(list).toContainText('Carla Suplente (suplente de Beto Bodega)');
  await list.getByRole('button', {name: 'Aprobar', exact: true}).click();
  await expect(page.getByRole('status')).toContainText('Registrado. Falta que actúe el resto');
  await expect(list).toContainText('En reemplazo de Beto Bodega.');
});
