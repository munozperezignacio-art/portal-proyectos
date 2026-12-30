import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPitch, criteriaIssue, depthColor, depthRange, depthTicks, gravelCriteria, isFlagged, pick3d, pileStates, scene3d, viewerSettings, viewerSummary } from '../src/utils/pileViewer.js';

const el = (id, extra = {}) => ({ id, numero: id, partida_id: 1, norte: 100 + Number(id), este: 200 + Number(id) * 2, frente: 'Edificio A', longitud_diseno: 10, ...extra });
const session = (fecha, pilas, estado = 'cerrada') => ({ id: fecha, partida_id: 1, fecha, estado, datos: { pilas } });
const row = (element_id, longitud, volumen, extra = {}) => ({ element_id, longitud, volumen, terminada: true, ...extra });
// Ø 1 m → 0.7854 m³ per metre.
const fixed = { diametro: '1,0' };
const kinds = piles => Object.fromEntries(piles.map(p => [p.id, p.kind]));

test('base data accepts decimal commas and ignores blanks or non-positive values', () => {
  assert.deepEqual(viewerSettings({ diametro: '0,66', longitud_proyecto: '12.5' }), { diametro: 0.66, longitud: 12.5 });
  assert.deepEqual(viewerSettings({ diametro: '', longitud_proyecto: '0' }), { diametro: null, longitud: null });
  assert.deepEqual(viewerSettings(undefined), { diametro: null, longitud: null });
});

test('the company criteria default to the bare geometric volume and reject nonsense', () => {
  assert.deepEqual(gravelCriteria({ factor_compactacion: '1,3', tolerancia_inferior: 5, tolerancia_superior: '10' }), { factor: 1.3, inferior: 5, superior: 10 });
  assert.deepEqual(gravelCriteria({}), { factor: 1, inferior: 0, superior: 0 });
  assert.deepEqual(gravelCriteria({ factor_compactacion: '0', tolerancia_inferior: '-3', tolerancia_superior: 'x' }), { factor: 1, inferior: 0, superior: 0 });
  assert.equal(criteriaIssue({ factor_compactacion: '1,3', tolerancia_inferior: '5', tolerancia_superior: '10' }), '');
  assert.equal(criteriaIssue({}), '');
  assert.match(criteriaIssue({ factor_compactacion: '0' }), /factor de compactación/);
  assert.match(criteriaIssue({ tolerancia_superior: '-1' }), /hacia arriba/);
  assert.match(criteriaIssue({ tolerancia_superior: 'mucho' }), /hacia arriba/);
  assert.match(criteriaIssue({ tolerancia_inferior: '120' }), /100 %/);
});

test('without company criteria a pile is flagged for gravel over its geometric volume, for a short length, or for both', () => {
  const piles = pileStates({ fixed, elements: ['1', '2', '3', '4', '5', '6'].map(id => el(id)),
    sessions: [session('2026-12-01', [row('1', 10, Math.PI / 4 * 10), row('2', 10, 9), row('3', 8, Math.PI / 4 * 8), row('4', 8, 9), row('6', 10, 7)])] });
  assert.deepEqual(kinds(piles), { 1: 'ok', 2: 'over', 3: 'short', 4: 'both', 5: 'pending', 6: 'under' });
  const [ok, over, short] = piles;
  assert.ok(Math.abs(ok.geometrico - Math.PI / 4 * 10) < 1e-9);
  assert.ok(Math.abs(over.desvio - (9 / (Math.PI / 4 * 10) - 1)) < 1e-9);
  // The geometric volume follows the executed length, not the design one.
  assert.ok(Math.abs(short.geometrico - Math.PI / 4 * 8) < 1e-9);
  assert.equal(short.faltante, 2);
  assert.deepEqual(viewerSummary(piles).counts, { ok: 1, over: 1, under: 1, short: 1, both: 1, unknown: 0, pending: 1 });
  assert.deepEqual(piles.filter(isFlagged).map(p => p.id), ['2', '3', '4', '6']);
});

test('expected gravel = geometric × compaction factor, conforming inside the ± range', () => {
  // Ø 1.1284 m gives 1 m³ per metre, so a 10 m pile has a geometric volume of 10 m³.
  const d = Math.sqrt(4 / Math.PI), criteria = { factor_compactacion: 1.3, tolerancia_inferior: 10, tolerancia_superior: 10 };
  const volumes = { 1: 13, 2: 11.7, 3: 14.3, 4: 11.6, 5: 14.4, 6: 10 };
  const piles = pileStates({ fixed: { diametro: String(d) }, criteria, elements: Object.keys(volumes).map(id => el(id)),
    sessions: [session('2026-12-01', Object.entries(volumes).map(([id, v]) => row(id, 10, v)))] });
  assert.deepEqual(kinds(piles), { 1: 'ok', 2: 'ok', 3: 'ok', 4: 'under', 5: 'over', 6: 'under' });
  const [first] = piles;
  assert.ok(Math.abs(first.esperado - 13) < 1e-9 && Math.abs(first.minimo - 11.7) < 1e-9 && Math.abs(first.maximo - 14.3) < 1e-9);
  assert.ok(Math.abs(first.desvio) < 1e-9);
  // The range can be uneven: nothing accepted below, 20 % above.
  const uneven = pileStates({ fixed: { diametro: String(d) }, criteria: { factor_compactacion: 1.3, tolerancia_superior: 20 }, elements: [el('1'), el('2')],
    sessions: [session('2026-12-01', [row('1', 10, 12.9), row('2', 10, 15.5)])] });
  assert.deepEqual(kinds(uneven), { 1: 'under', 2: 'ok' });
});

test('the work length applies to piles without their own, and rounding is not a short pile', () => {
  const elements = [el('1', { longitud_diseno: null }), el('2', { longitud_diseno: 6 }), el('3', { longitud_diseno: null })];
  const sessions = [session('2026-12-01', [row('1', 11.5, Math.PI / 4 * 11.5), row('2', 6, Math.PI / 4 * 6), row('3', 11.996, Math.PI / 4 * 11.996)])];
  const piles = pileStates({ elements, sessions, fixed: { ...fixed, longitud_proyecto: '12' } });
  assert.deepEqual(piles.map(p => p.diseno), [12, 6, 12]);
  assert.deepEqual(kinds(piles), { 1: 'short', 2: 'ok', 3: 'ok' });
});

test('missing base data never invents a verdict', () => {
  const elements = [el('1', { longitud_diseno: null }), el('2', { longitud_diseno: null })];
  const sessions = [session('2026-12-01', [row('1', 10, 9), row('2', '', '')])];
  const none = pileStates({ elements, sessions, fixed: {} });
  assert.deepEqual(kinds(none), { 1: 'unknown', 2: 'unknown' });
  assert.deepEqual(viewerSummary(none), { counts: { ok: 0, over: 0, under: 0, short: 0, both: 0, unknown: 2, pending: 0 }, total: 2, executed: 2, sinLargoProyecto: 2, sinLargoEjecutado: 1, sinDiametro: 2, sinVolumen: 1 });
  // With the diameter alone the gravel check already works.
  assert.equal(pileStates({ elements, sessions, fixed })[0].kind, 'over');
  // The diameter stored with the day wins over the configured one.
  assert.equal(pileStates({ elements, sessions: [session('2026-12-01', [row('1', 10, 9, { diametro: '1.2' })])], fixed })[0].kind, 'under');
});

test('only closed days up to the cutoff count; unfinished piles stay pending', () => {
  const elements = [el('1'), el('2'), el('3'), el('4')], V = Math.PI / 4 * 10;
  const sessions = [session('2026-12-01', [row('1', 10, V)]), session('2026-12-05', [row('2', 10, V)]), session('2026-12-02', [row('3', 10, V)], 'abierta'),
    session('2026-12-01', [row('4', 10, V, { terminada: false })], 'historica')];
  assert.deepEqual(kinds(pileStates({ elements, sessions, fixed, cutoff: '2026-12-03' })), { 1: 'ok', 2: 'pending', 3: 'pending', 4: 'pending' });
  assert.equal(pileStates({ elements, sessions, fixed, cutoff: '2026-12-05' })[1].fecha, '2026-12-05');
});

test('colour by depth runs from light (shallow) to dark (deep)', () => {
  const piles = pileStates({ fixed, elements: [el('1'), el('2'), el('3')], sessions: [session('2026-12-01', [row('1', 6, 5), row('2', 12, 9)])] });
  assert.deepEqual(depthRange(piles), { min: 6, max: 12 });
  assert.equal(depthColor(6, 6, 12).fill, 'rgb(191,219,254)');
  assert.equal(depthColor(12, 6, 12).fill, 'rgb(30,58,138)');
  assert.equal(depthRange([]), null);
});

test('3D: plan view keeps the plan, side view shows depth, and turning keeps the size', () => {
  const piles = pileStates({ fixed, elements: [el('1', { norte: 0, este: 0 }), el('2', { norte: 0, este: 20 }), el('3', { norte: 10, este: 0 })],
    sessions: [session('2026-12-01', [row('1', 10, 7), row('2', 5, 4)])] });
  const size = { width: 600, height: 400 };
  const plan = scene3d(piles, { ...size, yaw: 0, pitch: Math.PI / 2 }), by = scene => Object.fromEntries(scene.items.map(i => [i.pile.id, i]));
  const p = by(plan);
  assert.ok(p[2].X > p[1].X, 'east is to the right');
  assert.ok(p[3].top < p[1].top, 'north is up');
  assert.ok(Math.abs(p[1].bottom - p[1].top) < 1e-6, 'depth is hidden from above');
  const side = by(scene3d(piles, { ...size, yaw: 0, pitch: 0 }));
  const metre = scene3d(piles, { ...size, yaw: 0, pitch: 0 }).scale;
  assert.ok(Math.abs((side[1].bottom - side[1].top) - 10 * metre) < 1e-6, 'a 10 m pile hangs 10 m');
  assert.ok(Math.abs((side[2].bottom - side[2].top) - 5 * metre) < 1e-6);
  assert.equal(side[3].bottom, null, 'a pending pile has no executed body');
  assert.ok(Math.abs((side[3].design - side[3].top) - 10 * metre) < 1e-6, 'but shows its project length');
  assert.equal(scene3d(piles, { ...size, yaw: 1.3, pitch: 0.4 }).scale, plan.scale);
  assert.equal(scene3d(piles, { ...size, yaw: 0, pitch: 0, vscale: 2 }).depth, 10);
  assert.equal(scene3d([], size), null);
  assert.equal(clampPitch(5), Math.PI / 2);
  assert.ok(clampPitch(-1) > 0);
});

test('3D: a click picks the pile under it, nearest to the camera first', () => {
  const piles = pileStates({ fixed, elements: [el('1', { norte: 0, este: 0 }), el('2', { norte: 0, este: 20 })], sessions: [session('2026-12-01', [row('1', 10, 7)])] });
  const scene = scene3d(piles, { width: 600, height: 400, yaw: 0, pitch: 0.6 });
  const one = scene.items.find(i => i.pile.id === '1'), two = scene.items.find(i => i.pile.id === '2');
  assert.equal(pick3d(scene, one.X, one.top).id, '1');
  assert.equal(pick3d(scene, one.X, (one.top + one.bottom) / 2).id, '1', 'the body is clickable');
  assert.equal(pick3d(scene, two.X, (two.top + two.design) / 2).id, '2', 'so is a pending pile');
  assert.equal(pick3d(scene, 5, 5), null);
  assert.equal(pick3d(null, 5, 5), null);
});

test('the depth ruler uses round steps', () => {
  assert.deepEqual(depthTicks(12), [5, 10]);
  assert.deepEqual(depthTicks(6.5), [2, 4, 6]);
  assert.deepEqual(depthTicks(0), []);
});

test('picking a flag grades its piles from the mildest (light) to the worst (dark)', async () => {
  const { SCALE_KINDS, scaleColor, scaleInfo, scaleValue } = await import('../src/utils/pileViewer.js');
  // Ø 1.1284 m gives 1 m³ per metre: a 10 m pile expects 13 m³ and conforms between 11.7 and 14.3 m³.
  const d = Math.sqrt(4 / Math.PI), criteria = { factor_compactacion: 1.3, tolerancia_inferior: 10, tolerancia_superior: 10 };
  const piles = pileStates({ fixed: { diametro: String(d) }, criteria, elements: ['1', '2', '3', '4', '5', '6'].map(id => el(id)),
    sessions: [session('2026-12-01', [row('1', 10, 13), row('2', 10, 15.6), row('3', 10, 19.5), row('4', 10, 10.4), row('5', 8, 10.4), row('6', 6, 13)])] });
  assert.deepEqual(kinds(piles), { 1: 'ok', 2: 'over', 3: 'over', 4: 'under', 5: 'short', 6: 'both' });
  assert.deepEqual(SCALE_KINDS, ['over', 'under', 'short']);
  const round = v => v == null ? null : Number(v.toFixed(6));
  // Excess and deficit are percentages of the expected gravel; a pile with two flags is in both scales.
  assert.deepEqual(piles.map(p => round(scaleValue(p, 'over'))), [null, 20, 50, null, null, round((13 / 7.8 - 1) * 100)]);
  assert.deepEqual(piles.map(p => round(scaleValue(p, 'under'))), [null, null, null, 20, null, null]);
  assert.deepEqual(piles.map(p => round(scaleValue(p, 'short'))), [null, null, null, null, 2, 4]);
  const over = scaleInfo(piles, 'over');
  assert.deepEqual([over.count, round(over.min), over.unit], [3, 20, '%']);
  assert.deepEqual({ ...scaleInfo(piles, 'short'), title: undefined }, { kind: 'short', title: undefined, unit: 'm', digits: 2, count: 2, min: 2, max: 4 });
  assert.equal(scaleInfo(piles, 'ok'), null);
  assert.equal(scaleInfo([], 'under').count, 0);
  assert.equal(scaleColor('short', 2, 2, 4).fill, 'rgb(254,202,202)');
  assert.equal(scaleColor('short', 4, 2, 4).fill, 'rgb(127,29,29)');
  // A single value has no range: it takes the strongest colour.
  assert.equal(scaleColor('under', 20, 20, 20).fill, 'rgb(12,74,110)');
});

test('workCriteria: la obra reemplaza solo los valores que define; el resto viene de la empresa', async () => {
  const { workCriteria, gravelCriteria } = await import('../src/utils/pileViewer.js');
  const company = { factor_compactacion: 1.3, tolerancia_inferior: 10, tolerancia_superior: 10 };
  assert.deepEqual(gravelCriteria(workCriteria(company, { diametro: '0,66' })), { factor: 1.3, inferior: 10, superior: 10 });
  assert.deepEqual(gravelCriteria(workCriteria(company, { factor_compactacion: '1,2', tolerancia_superior: 0, tolerancia_inferior: ' ' })), { factor: 1.2, inferior: 10, superior: 0 });
  assert.deepEqual(gravelCriteria(workCriteria({}, {})), { factor: 1, inferior: 0, superior: 0 });
});
