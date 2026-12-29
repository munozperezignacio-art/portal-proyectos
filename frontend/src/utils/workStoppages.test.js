import test from 'node:test';
import assert from 'node:assert/strict';
import { stoppageDuration, stoppageDays, stoppageAmount, grantedTermDays, shiftWorkdays, effectiveFinish, stoppageNonWorkingDays, termHistory, summarizeStoppages, stoppageIdleDays, workdayChecker, formatStoppageAmounts, stoppageTermLabel, stoppageDurationLabel, stoppageWhen } from './workStoppages.js';

const nine = () => 9;
const row = (id, extra) => ({ id, modalidad: 'horas', fecha: '2026-12-17', fecha_hasta: '2026-12-17', horas: 4.5, horas_jornada: 9, alcance: 'obra', responsable: 'Mandante', motivo: 'Interferencia', se_cobra: true, monto_hora: 185000, moneda: 'CLP', da_plazo: true, estado: 'Presentada', ...extra });
const sample = [
  row(1, { modalidad: 'dias', fecha: '2026-12-14', fecha_hasta: '2026-12-15', horas: 18, estado: 'Aprobada', resuelto_el: '2026-12-16T10:00:00Z', motivo: 'Falta entrega de terreno' }),
  row(2),
  row(3, { fecha: '2026-12-21', fecha_hasta: '2026-12-21', horas: 4, responsable: 'Clima / fuerza mayor', motivo: 'Lluvia', se_cobra: false, monto_hora: 0, estado: 'Aprobada', resuelto_el: '2026-12-22T10:00:00Z' }),
  row(4, { fecha: '2026-12-22', fecha_hasta: '2026-12-22', horas: 3, alcance: 'equipo', alcance_detalle: 'Pilotera', responsable: 'Propio', motivo: 'Falla de equipo', se_cobra: false, monto_hora: 0, da_plazo: false, estado: 'Registrada' }),
  row(5, { modalidad: 'dias', fecha: '2026-12-23', fecha_hasta: '2026-12-23', horas: 9, motivo: 'Orden de detención' }),
];

test('hours between two times use the work schedule of that day', () => {
  assert.deepEqual(stoppageDuration({ modalidad: 'horas', fecha: '2026-12-17', hora_desde: '08:00', hora_hasta: '12:30' }, nine), { horas: 4.5, horas_jornada: 9, dias: 0.5, fecha: '2026-12-17', fecha_hasta: '2026-12-17', jornadas: 1 });
  assert.equal(stoppageDuration({ modalidad: 'horas', fecha: '2026-12-17', hora_desde: '08:00', hora_hasta: '12:00' }, () => 8).dias, 0.5);
  assert.equal(stoppageDuration({ modalidad: 'horas', fecha: '2026-12-19', hora_desde: '08:00', hora_hasta: '11:00' }, () => 0).horas_jornada, 9);
  assert.throws(() => stoppageDuration({ modalidad: 'horas', fecha: '2026-12-17', hora_desde: '12:00', hora_hasta: '08:00' }, nine), /posterior/);
  assert.throws(() => stoppageDuration({ modalidad: 'horas', fecha: '2026-12-17', hora_desde: '', hora_hasta: '08:00' }, nine), /hora/);
  assert.throws(() => stoppageDuration({ modalidad: 'horas', fecha: '', hora_desde: '08:00', hora_hasta: '09:00' }, nine), /fecha/);
});

test('full days count only working days of the range', () => {
  const isWorkday = workdayChecker(['2026-12-25']);
  assert.deepEqual(stoppageDuration({ modalidad: 'dias', fecha: '2026-12-14', fecha_hasta: '2026-12-15' }, nine, isWorkday), { horas: 18, horas_jornada: 9, dias: 2, fecha: '2026-12-14', fecha_hasta: '2026-12-15', jornadas: 2 });
  // Jueves 24 a lunes 28: el 25 es feriado y el fin de semana no cuenta.
  assert.equal(stoppageDuration({ modalidad: 'dias', fecha: '2026-12-24', fecha_hasta: '2026-12-28' }, nine, isWorkday).dias, 2);
  assert.equal(stoppageDuration({ modalidad: 'dias', fecha: '2026-12-14', fecha_hasta: '2026-12-15' }, d => d === '2026-12-14' ? 9 : 8, isWorkday).horas_jornada, 8.5);
  assert.throws(() => stoppageDuration({ modalidad: 'dias', fecha: '2026-12-26', fecha_hasta: '2026-12-27' }, nine, isWorkday), /hábiles/);
  assert.throws(() => stoppageDuration({ modalidad: 'dias', fecha: '2026-12-15', fecha_hasta: '2026-12-14' }, nine, isWorkday), /posterior/);
});

test('amount is hours times hourly rate only when charged', () => {
  assert.equal(stoppageAmount(sample[1]), 832500);
  assert.equal(stoppageAmount(sample[0]), 3330000);
  assert.equal(stoppageAmount(sample[2]), 0);
  assert.equal(stoppageAmount({ se_cobra: true, horas: 4.5, monto_hora: 1.25, moneda: 'UF' }), 5.63);
  assert.equal(stoppageDays({ horas: 4, horas_jornada: 9 }), 0.44);
  assert.equal(stoppageDays({ horas: 4, horas_jornada: 9, dias_equivalentes: '0.44' }), 0.44);
});

test('only approved stoppages with term right add whole days; fractions accumulate', () => {
  assert.deepEqual(grantedTermDays(sample), { total: 2.44, whole: 2, fraction: 0.44 });
  assert.deepEqual(grantedTermDays([]), { total: 0, whole: 0, fraction: 0 });
  const approved = sample.map(r => ({ ...r, estado: r.estado === 'Presentada' ? 'Aprobada' : r.estado }));
  assert.deepEqual(grantedTermDays(approved), { total: 3.94, whole: 3, fraction: 0.94 });
  // Dos medias jornadas completan un día.
  assert.equal(grantedTermDays([row(1, { estado: 'Aprobada' }), row(2, { estado: 'Aprobada' })]).whole, 1);
  assert.equal(grantedTermDays([row(1, { estado: 'Aprobada', da_plazo: false })]).whole, 0);
  assert.equal(grantedTermDays([row(1, { estado: 'Rechazada' })]).whole, 0);
});

test('current finish is the original date plus granted working days', () => {
  const isWorkday = workdayChecker(['2027-01-01']);
  assert.equal(shiftWorkdays('2027-01-15', 0, isWorkday), '2027-01-15');
  assert.equal(shiftWorkdays('2027-01-15', 2, isWorkday), '2027-01-19');
  assert.equal(shiftWorkdays('2026-12-31', 1, isWorkday), '2027-01-04');
  assert.equal(shiftWorkdays('', 2, isWorkday), '');
  assert.equal(effectiveFinish('2027-01-15', sample, isWorkday), '2027-01-19');
  assert.equal(effectiveFinish('2027-01-15T00:00:00', [], isWorkday), '2027-01-15');
  assert.equal(effectiveFinish('', sample, isWorkday), '');
});

test('approved whole-work stoppages become non-working days of the work calendar', () => {
  assert.deepEqual(stoppageNonWorkingDays(sample), ['2026-12-14', '2026-12-15']);
  const halves = [row(1, { estado: 'Aprobada', fecha: '2026-12-16', fecha_hasta: '2026-12-16' }), row(2, { estado: 'Aprobada', fecha: '2026-12-17', fecha_hasta: '2026-12-17' })];
  assert.deepEqual(stoppageNonWorkingDays(halves), ['2026-12-17']);
  assert.deepEqual(stoppageNonWorkingDays([row(1, { estado: 'Aprobada', modalidad: 'dias', alcance: 'partida', partida_id: 7 })]), []);
  assert.deepEqual(stoppageNonWorkingDays([row(1, { estado: 'Presentada', modalidad: 'dias' })]), []);
  assert.deepEqual(stoppageNonWorkingDays([row(1, { estado: 'Aprobada', modalidad: 'dias', fecha: '2026-12-18', fecha_hasta: '2026-12-21', horas: 18 })]), ['2026-12-18', '2026-12-21']);
});

test('term history shows which approval moved the date', () => {
  const history = termHistory('2027-01-15', sample);
  assert.deepEqual(history.map(h => [h.row.id, h.days, h.accumulated, h.before, h.after, h.moved]), [[1, 2, 2, '2027-01-15', '2027-01-19', true], [3, 0.44, 2.44, '2027-01-19', '2027-01-19', false]]);
});

test('summary matches the proposal example', () => {
  const s = summarizeStoppages(sample, { original: '2027-01-15' });
  assert.equal(s.count, 5); assert.equal(s.hours, 38.5); assert.equal(s.equivalentDays, 4.27);
  assert.deepEqual(s.granted, { total: 2.44, whole: 2, fraction: 0.44 });
  assert.equal(s.reviewDays, 1.5);
  assert.deepEqual(s.amounts, { total: { CLP: 5827500, UF: 0 }, aprobado: { CLP: 3330000, UF: 0 }, enRevision: { CLP: 2497500, UF: 0 } });
  assert.deepEqual(s.byResponsible, [{ name: 'Mandante', hours: 31.5 }, { name: 'Clima / fuerza mayor', hours: 4 }, { name: 'Propio', hours: 3 }]);
  assert.equal(s.current, '2027-01-19'); assert.equal(s.ifReviewApproved, '2027-01-20');
  const cut = summarizeStoppages(sample, { cutoff: '2026-12-16', original: '2027-01-15' });
  assert.equal(cut.count, 1); assert.equal(cut.hours, 18);
  const rejected = summarizeStoppages([row(1, { estado: 'Rechazada' })], { original: '2027-01-15' });
  assert.equal(rejected.count, 0); assert.equal(rejected.rejected, 1); assert.equal(rejected.amounts.total.CLP, 0); assert.equal(rejected.current, '2027-01-15');
  assert.equal(summarizeStoppages([], {}).current, '');
});

test('full-day stoppages feed the projection as idle days', () => {
  assert.deepEqual(stoppageIdleDays(sample).map(d => [d.fecha, d.partida_id, d.motivo]), [['2026-12-14', null, 'Paralización'], ['2026-12-15', null, 'Paralización'], ['2026-12-23', null, 'Paralización']]);
  assert.deepEqual(stoppageIdleDays([row(9, { modalidad: 'dias', alcance: 'partida', partida_id: 7 })]).map(d => d.partida_id), [7]);
  assert.deepEqual(stoppageIdleDays([row(9, { modalidad: 'dias', estado: 'Rechazada' }), row(10, { modalidad: 'dias', alcance: 'equipo' })]), []);
});

test('labels', () => {
  assert.equal(formatStoppageAmounts({ CLP: 3330000, UF: 0 }), '$3.330.000');
  assert.equal(formatStoppageAmounts({ CLP: 0, UF: 0 }), '$0');
  assert.match(formatStoppageAmounts({ CLP: 1000, UF: 2.5 }), /^\$1\.000 \+ 2,50 UF$/);
  assert.equal(stoppageTermLabel(sample[0]), '+2 días');
  assert.equal(stoppageTermLabel(sample[1]), '+0,5 días, en revisión');
  assert.equal(stoppageTermLabel(sample[3]), 'No aplica');
  assert.equal(stoppageDurationLabel(sample[0]), '2 días (18 h)');
  assert.equal(stoppageDurationLabel(sample[1]), '4,5 h');
  assert.equal(stoppageWhen(sample[0]), '14/12/2026 al 15/12/2026 · días completos');
  assert.equal(stoppageWhen({ ...sample[1], hora_desde: '08:00:00', hora_hasta: '12:30:00' }), '17/12/2026 · 08:00 a 12:30');
});
