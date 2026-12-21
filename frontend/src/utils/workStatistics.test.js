import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeClock, workedHours, totalWorkedHours, weeklyEarnedProgress, laborProductivity, crewProductivity, reportLaborHours, safetyIndicators, plannerPerformance, weekStart } from './workStatistics.js';
import { buildExecutiveReportHtml } from './executiveReportHtml.js';

test('clock formats with a.m./p.m. are normalized to 24 h', () => {
  assert.equal(normalizeClock('08:00 a.m.'), '08:00');
  assert.equal(normalizeClock('06:00 p.m.'), '18:00');
  assert.equal(normalizeClock('12:30 AM'), '00:30');
  assert.equal(normalizeClock('18:45'), '18:45');
  assert.equal(normalizeClock('25:00'), null);
});

test('worked hours use stored hours, then entry/exit, then the ordinary day', () => {
  assert.equal(workedHours({ asistencia: 'PRESENTE', horas_ordinarias: 9, horas_extras_auto: 2, horas_extras_manual: 0 }), 11);
  assert.equal(workedHours({ asistencia: 'PRESENTE', horas_ordinarias: 9, horas_extras_auto: 1, horas_extras_manual: 3 }), 12);
  assert.equal(workedHours({ asistencia: 'PRESENTE', horas_ordinarias: 0, ingreso: '08:00 a.m.', salida: '06:00 p.m.', colacion: null }), 9);
  assert.equal(workedHours({ asistencia: 'PRESENTE', ingreso: '08:00', salida: '13:00', colacion: null }), 5);
  assert.equal(workedHours({ asistencia: 'PRESENTE', jornada_ordinaria_horas: 8 }), 8);
  assert.equal(workedHours({ asistencia: 'PRESENTE' }), 9);
  assert.equal(workedHours({ asistencia: 'AUSENTE', horas_ordinarias: 9 }), 0);
  assert.equal(totalWorkedHours([{ asistencia: 'presente', horas_ordinarias: 9, horas_extras_auto: 1 }, { asistencia: 'Ausente' }]), 10);
});

test('weekly earned progress is weighted by sale and compared with the required pace', () => {
  const parts = [{ id: 1, partida: 'A', unidad: 'm3', cantidad: 100, pu: 10 }, { id: 2, partida: 'B', unidad: 'm2', cantidad: 10, pu: 900 }];
  const reports = [{ partida_id: 1, fecha: '2026-11-02', cantidad: 50 }, { partida_id: 2, fecha: '2026-11-10', cantidad: 1 }, { partida_id: 2, fecha: '2026-11-30', cantidad: 1 }];
  const r = weeklyEarnedProgress({ parts, reports, cutoff: '2026-11-30', baselineFinish: '2026-12-28', weeks: 5 });
  assert.equal(r.total, 10000);
  assert.equal(r.earnedPct, (500 + 1800) / 100);
  assert.deepEqual(r.rows.map(x => x.week), ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'].slice(-5));
  assert.equal(r.rows.find(x => x.week === '2026-11-02').pct, 5);
  assert.equal(r.recentWeeklyPct, (5 + 9 + 0 + 0) / 4);
  assert.equal(r.requiredWeeklyPct, (100 - 23) / 4);
  assert.equal(weekStart('2026-12-06'), '2026-11-30');
});

test('crew hours come from attendance and are shared among the crew reports of the day', () => {
  const attendance = [{ trabajador: 'Ana Pérez', asistencia: 'PRESENTE', horas_ordinarias: 9, fecha: '2026-11-02' }, { trabajador: 'LUIS SOTO', asistencia: 'PRESENTE', horas_ordinarias: 9, fecha: '2026-11-02' }];
  const reports = [
    { partida_id: 1, fecha: '2026-11-02', cantidad: 9, cuadrilla_id: 7, cuadrilla_miembros: ['ANA PEREZ', 'Luis Soto'] },
    { partida_id: 2, fecha: '2026-11-02', cantidad: 3, cuadrilla_id: 7, cuadrilla_miembros: ['ANA PEREZ', 'Luis Soto'] },
    { partida_id: 2, fecha: '2026-11-03', cantidad: 3, horas_cuadrilla: 6 },
    { partida_id: 1, fecha: '2026-11-03', cantidad: 3, cuadrilla_miembros: [] },
  ];
  const hours = reportLaborHours(reports, attendance);
  assert.equal(hours.get(reports[0]).hours, 9);
  assert.equal(hours.get(reports[2]).source, 'reportadas');
  assert.equal(hours.get(reports[3]), null);
  const rows = laborProductivity({ parts: [{ id: 1, partida: 'A', unidad: 'm3' }, { id: 2, partida: 'B', unidad: 'm2' }], reports, attendance, cutoff: '2026-11-30' });
  assert.equal(rows[0].hhPerUnit, 1); assert.equal(rows[0].measured, 1); assert.equal(rows[0].reports, 2);
  assert.equal(rows[1].hhPerUnit, 15 / 6);
});

test('safety indicators include leading activity per 1,000 HH', () => {
  const s = safetyIndicators({ hht: 20000, accidents: 1, lostDays: 4, preventive: [{ categoria: 'Charla' }, { categoria: 'Charla' }, { categoria: 'Inspección' }] });
  assert.equal(s.frequency, 50); assert.equal(s.severity, 200); assert.equal(s.preventivePer1000h, .15); assert.equal(s.preventivePerEvent, 3);
  assert.deepEqual(s.categories[0], { categoria: 'Charla', count: 2 });
});

test('PPC counts only evaluated commitments and ranks causes', () => {
  const p = plannerPerformance([
    { semana: '2026-11-02', estado: 'Cumplido' }, { semana: '2026-11-02', estado: 'No cumplido', causa_no_cumplimiento: 'Material' }, { semana: '2026-11-02', estado: 'Comprometido' },
    { semana: '2026-11-09', estado: 'Cumplido' }, { semana: '2026-11-16', estado: 'No cumplido', causa_no_cumplimiento: 'Material' }, { semana: '2026-11-16', estado: 'No cumplido', causa_no_cumplimiento: 'Clima' },
  ]);
  assert.deepEqual(p.rows.map(r => r.ppc), [50, 100, 0]);
  assert.equal(p.averagePpc, 50);
  assert.deepEqual(p.causes[0], { cause: 'Material', count: 2 });
});

test('executive report CPI and EAC are cost based and need the budget margin', () => {
  const base = { schedule: { frecuencia: 'Semanal' }, company: 'E', selected: ['Obra'], advances: [{ obra_nombre: 'Obra', partida: 'A', cantidad: 50, created_at: new Date().toISOString() }], attendance: [], costs: [{ obra_nombre: 'Obra', monto: 400, fecha: new Date().toISOString().slice(0,10), created_at: new Date().toISOString() }], nonConformities: [], prevention: [], parts: [{ obra_nombre: 'Obra', partida: 'A', cantidad_presupuestada: 100, costo_por_dia: 10 }] };
  const without = buildExecutiveReportHtml(base).indicators;
  assert.equal(without.cpi, null); assert.equal(without.eac, null);
  const withMargin = buildExecutiveReportHtml({ ...base, margins: { Obra: 20 } }).indicators;
  assert.equal(withMargin.ev, 500); assert.equal(withMargin.ac, 400);
  assert.equal(withMargin.cpi, 1); assert.equal(withMargin.eac, 800);
});

test('crew productivity separates two crews on the same item and keeps unassigned progress apart', () => {
  const parts = [{ id: 1, partida: 'Pilas', unidad: 'UND' }];
  const reports = [
    { partida_id: 1, fecha: '2026-11-02', cantidad: 6, cuadrilla_id: 10, cuadrilla_nombre: 'Cuadrilla A', cuadrilla_miembros: ['Ana'] },
    { partida_id: 1, fecha: '2026-11-02', cantidad: 4, cuadrilla_id: 20, cuadrilla_nombre: 'Cuadrilla B', cuadrilla_miembros: ['Beto'] },
    { partida_id: 1, fecha: '2026-11-03', cantidad: 2, cuadrilla_id: 10, cuadrilla_nombre: 'Cuadrilla A', cuadrilla_miembros: ['Ana'] },
    { partida_id: 1, fecha: '2026-11-03', cantidad: 3 },
  ];
  const attendance = [
    { fecha: '2026-11-02', trabajador: 'Ana', asistencia: 'PRESENTE', horas_ordinarias: 9 },
    { fecha: '2026-11-02', trabajador: 'Beto', asistencia: 'PRESENTE', horas_ordinarias: 8 },
  ];
  const rows = crewProductivity({ parts, reports, attendance, cutoff: '2026-11-30' });
  assert.deepEqual(rows.map(r => [r.crew, r.quantity, r.days]), [['Cuadrilla A', 8, 2], ['Cuadrilla B', 4, 1], ['Sin cuadrilla', 3, 1]]);
  assert.equal(rows[0].hhPerUnit, 9 / 6);
  assert.equal(rows[0].perDay, 4);
  assert.equal(rows[1].hhPerUnit, 2);
  assert.equal(rows[2].hhPerUnit, null);
});
