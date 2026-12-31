import test from 'node:test';
import assert from 'node:assert/strict';
import {applyApprovedCharges} from './approvedChargeCosts.js';
import {applyMachineryAllocations} from './costControl.js';

const row = (id, date, monto, extra = {}) => ({equipo_id: String(id), fecha: date, monto, obra_id: 9, obra_nombre: 'Obra', equipo_patente: `EQ-${id}`, estado_costo: 'pendiente', origen_costo: 'Asignación vigente', ...extra});
const charge = (daily, extra = {}) => ({id: 70, obra_id: 9, desde: '2026-11-01', hasta: '2026-11-30', revision: {aprobado_at: '2026-12-05T10:00:00Z'}, documento: {daily}, ...extra});
const day = (id, date, amount) => ({equipmentId: String(id), code: `EQ-${id}`, date, amount, hours: 8});
const options = {rentedIds: [3], periods: [{id: 40, equipo_id: 2, obra_id: 9, desde: '2026-10-01', hasta: null, equipo_tipo: 'Martillo', equipo_patente: 'MH-02'}], obraId: 9, obraName: 'Obra', cutoff: '2026-12-31'};

test('el cargo aprobado reemplaza el costo de los equipos propios en su período', () => {
  const rows = [row(1, '2026-11-03', 500), row(1, '2026-11-04', 500), row(1, '2026-11-05', 500), row(3, '2026-11-03', 900), row(1, '2026-12-01', 500), row(1, '2026-10-30', 500)];
  // El cargo cobra el 3 completo, el 4 a la mitad, no cobra el 5 y agrega al aditamento 2 el día 3.
  const {rows: out, summary} = applyApprovedCharges(rows, [charge([day(1, '2026-11-03', 500), day(1, '2026-11-04', 250), day(2, '2026-11-03', 100), day(3, '2026-11-03', 1)])], options);
  const amount = (id, date) => out.find(r => r.equipo_id === String(id) && r.fecha === date)?.monto;
  assert.equal(amount(1, '2026-11-03'), 500);
  assert.equal(amount(1, '2026-11-04'), 250);
  assert.equal(amount(1, '2026-11-05'), undefined, 'un día que el cargo no cobra deja de ser costo');
  assert.equal(amount(2, '2026-11-03'), 100, 'un día que el cargo cobra y no estaba, se agrega');
  assert.equal(amount(3, '2026-11-03'), 900, 'los arrendados no cambian, aunque vinieran en el documento');
  assert.equal(amount(1, '2026-12-01'), 500); assert.equal(amount(1, '2026-10-30'), 500);
  const added = out.find(r => r.equipo_id === '2');
  assert.equal(added.equipo_tipo, 'Martillo'); assert.equal(added.periodo_id, 40); assert.equal(added.origen_costo, 'Cargo aprobado por la obra'); assert.equal(added.estado_costo, 'confirmado');
  assert.equal(out.find(r => r.equipo_id === '1' && r.fecha === '2026-11-04').monto_base, 500);
  assert.deepEqual(summary, [{id: 70, desde: '2026-11-01', hasta: '2026-11-30', antes: 1500, despues: 850, quitados: 1, agregados: 1}]);
});

test('sin cargo aprobado, o sin conocer la flota, los costos quedan como estaban', () => {
  const rows = [row(1, '2026-11-03', 500)];
  assert.equal(applyApprovedCharges(rows, [], options).rows, rows);
  assert.equal(applyApprovedCharges(rows, [charge([])], {...options, known: false}).rows, rows);
  // Un cargo aprobado vacío deja el mes en cero para los equipos propios.
  assert.deepEqual(applyApprovedCharges(rows, [charge([])], options).rows, []);
});

test('el reparto a partidas se conserva y se aplica al monto aprobado', () => {
  const {rows} = applyApprovedCharges([row(1, '2026-11-04', 500)], [charge([day(1, '2026-11-04', 250), day(2, '2026-11-04', 100)])], options);
  const out = applyMachineryAllocations(rows, [{equipo_id: '1', fecha: '2026-11-04', distribucion: [{partida_id: 5, porcentaje: 60}, {partida_id: 6, porcentaje: 40}], version: 1}]);
  const one = out.find(r => r.equipo_id === '1'), two = out.find(r => r.equipo_id === '2');
  assert.deepEqual(one.obra_liquidaciones_partidas.map(l => l.monto_imputado), [150, 100]);
  assert.deepEqual(two.obra_liquidaciones_partidas, [], 'el día agregado queda por repartir');
});

test('si dos cargos aprobados se cruzan, manda el aprobado más tarde', () => {
  const first = charge([day(1, '2026-11-03', 500)]), second = charge([day(1, '2026-11-03', 300)], {id: 71, revision: {aprobado_at: '2026-12-09T10:00:00Z'}});
  assert.equal(applyApprovedCharges([row(1, '2026-11-03', 500)], [second, first], options).rows[0].monto, 300);
});

test('un día de equipo compartido por resolver queda resuelto por el cargo aprobado', () => {
  const pending = (id, date) => row(id, date, 0, {pendiente_obra: true, monto_candidato: 500, origen_costo: 'Pendiente de elegir obra'});
  const rows = [pending(1, '2026-11-03'), pending(1, '2026-11-04'), pending(1, '2026-12-02'), pending(4, '2026-12-03'), pending(4, '2026-12-04')];
  const other = charge([day(4, '2026-12-03', 700), day(4, '2026-12-04', 0)], {id: 80, obra_id: 5, desde: '2026-12-01', hasta: '2026-12-31'});
  const {rows: out, summary} = applyApprovedCharges(rows, [charge([day(1, '2026-11-03', 500)]), other], options);
  const find = (id, date) => out.find(r => r.equipo_id === String(id) && r.fecha === date);
  // Dentro del período aprobado de esta obra: cobrado si el cargo lo cobra, sin costo si no.
  assert.equal(find(1, '2026-11-03').monto, 500); assert.equal(find(1, '2026-11-03').pendiente_obra, false);
  assert.equal(find(1, '2026-11-04'), undefined);
  // Fuera del período sigue por resolver.
  assert.equal(find(1, '2026-12-02').pendiente_obra, true);
  // El cargo aprobado de otra obra cobra el día 3: aquí deja de estar por resolver. El 4 no lo cobra y sigue.
  assert.equal(find(4, '2026-12-03'), undefined);
  assert.equal(find(4, '2026-12-04').pendiente_obra, true);
  assert.deepEqual(summary.map(s => [s.id, s.antes, s.despues]), [[70, 0, 500]]);
});

test('manda el rango del cargo: parcial, entre dos meses y dos cargos en el mismo mes', () => {
  const rows = ['2026-11-20', '2026-11-21', '2026-12-10', '2026-12-20', '2026-12-21', '2026-12-28'].map(date => row(1, date, 500));
  const amounts = charges => Object.fromEntries(applyApprovedCharges(rows, charges, options).rows.map(r => [r.fecha, r.monto]));
  // Del 21 de noviembre al 20 de diciembre: solo se corrigen esos días, en los dos meses.
  const cross = charge([day(1, '2026-11-21', 300), day(1, '2026-12-20', 300)], {desde: '2026-11-21', hasta: '2026-12-20'});
  assert.deepEqual(amounts([cross]), {'2026-11-20': 500, '2026-11-21': 300, '2026-12-20': 300, '2026-12-21': 500, '2026-12-28': 500});
  // Un segundo cargo del 21 al 27 de diciembre corrige su tramo y deja el 28 como estaba.
  const second = charge([day(1, '2026-12-21', 100)], {id: 72, desde: '2026-12-21', hasta: '2026-12-27', revision: {aprobado_at: '2026-12-30T10:00:00Z'}});
  assert.deepEqual(amounts([cross, second]), {'2026-11-20': 500, '2026-11-21': 300, '2026-12-20': 300, '2026-12-21': 100, '2026-12-28': 500});
  // Traslapados: el día 20 de diciembre vale una sola vez, lo del aprobado más tarde.
  const overlap = charge([day(1, '2026-12-20', 50)], {id: 73, desde: '2026-12-15', hasta: '2026-12-20', revision: {aprobado_at: '2026-12-31T10:00:00Z'}});
  assert.equal(amounts([cross, overlap])['2026-12-20'], 50);
  assert.equal(applyApprovedCharges(rows, [cross, overlap], options).rows.filter(r => r.fecha === '2026-12-20').length, 1);
});
