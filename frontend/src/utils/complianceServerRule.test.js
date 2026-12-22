import test from 'node:test';
import assert from 'node:assert/strict';
import * as web from './myCompliance.js';
import * as server from '../../../supabase/functions/_shared/complianceWorks.mjs';

// El aviso automático de pendientes usa una copia de la regla de obras: debe decidir lo mismo que la web y la app.
test('la regla de obras del servidor es la misma de la web', () => {
  const people = [{ id: 1, obras: 'IP- CAM Coquimbo, IP- ASTURIAS III' }, { id: 2, obras: '' }, { id: 3, obras: 'Todas' }, { id: 4, obras: 'Obra sin ficha' }];
  const works = [
    { nombre: 'IP- CAM Coquimbo', estado: 'Terminada', fecha_inicio_real: '2026-10-26', fecha_termino_real: '2026-10-30' },
    { nombre: 'IP- ASTURIAS III', estado: 'Activa' }, { nombre: 'Bodega', estado: 'Archivada' },
  ];
  assert.deepEqual([...server.assigneeWorks(people, works)], [...web.assigneeWorks(people, works)]);
  const byUser = web.assigneeWorks(people, works);
  for (const day of ['2026-10-20', '2026-10-28', '2026-12-21']) for (const id of [1, 2, 3, 4, 9]) {
    assert.equal(server.complianceHasWork(byUser.get(id), day), web.complianceHasWork(byUser.get(id), day), `${id} ${day}`);
  }
  assert.equal(web.complianceHasWork([byUser.get(1)[0]], '2026-12-21'), false);
  assert.equal(web.complianceHasWork(byUser.get(2), '2026-12-21'), false);
  assert.equal(web.complianceHasWork(byUser.get(4), '2026-12-21'), true);
});
