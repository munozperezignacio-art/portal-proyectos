import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPitch, depthColor, depthRange, depthTicks, pick3d, pileStates, scene3d, viewerSettings, viewerSummary } from '../src/utils/pileViewer.js';

const el = (id, extra = {}) => ({ id, numero: id, partida_id: 1, norte: 100 + Number(id), este: 200 + Number(id) * 2, frente: 'Edificio A', longitud_diseno: 10, ...extra });
const session = (fecha, pilas, estado = 'cerrada') => ({ id: fecha, partida_id: 1, fecha, estado, datos: { pilas } });
const row = (element_id, longitud, volumen, extra = {}) => ({ element_id, longitud, volumen, terminada: true, ...extra });
// Ø 1 m → 0.7854 m³ per metre.
const fixed = { diametro: '1,0' };
const kinds = piles => Object.fromEntries(piles.map(p => [p.id, p.kind]));

test('base data accepts decimal commas and ignores blanks or non-positive values', () => {
  assert.deepEqual(viewerSettings({ diametro: '0,66', longitud_proyecto: '12.5', sobreconsumo_admitido: '20' }), { diametro: 0.66, longitud: 12.5, tolerancia: 20 });
  assert.deepEqual(viewerSettings({ diametro: '', longitud_proyecto: '0', sobreconsumo_admitido: 'x' }), { diametro: null, longitud: null, tolerancia: 0 });
  assert.deepEqual(viewerSettings(undefined), { diametro: null, longitud: null, tolerancia: 0 });
});

test('a pile is flagged for gravel over its geometric volume, for a short length, or for both', () => {
  const piles = pileStates({ fixed, elements: ['1', '2', '3', '4', '5'].map(id => el(id)),
    sessions: [session('2026-12-01', [row('1', 10, 7.8), row('2', 10, 9), row('3', 8, 6), row('4', 8, 9)])] });
  assert.deepEqual(kinds(piles), { 1: 'ok', 2: 'over', 3: 'short', 4: 'both', 5: 'pending' });
  const [ok, over, short] = piles;
  assert.ok(Math.abs(ok.geometrico - Math.PI / 4 * 10) < 1e-9);
  assert.ok(Math.abs(over.exceso - (9 / (Math.PI / 4 * 10) - 1)) < 1e-9);
  // The geometric volume follows the executed length, not the design one.
  assert.ok(Math.abs(short.geometrico - Math.PI / 4 * 8) < 1e-9);
  assert.equal(short.faltante, 2);
  assert.deepEqual(viewerSummary(piles).counts, { ok: 1, over: 1, short: 1, both: 1, unknown: 0, pending: 1 });
});

test('the admitted overconsumption moves the gravel threshold', () => {
  const data = { elements: [el('1'), el('2')], sessions: [session('2026-12-01', [row('1', 10, 9), row('2', 10, 11)])] };
  // 9 m³ is +14.6 % and 11 m³ is +40 % over 7.854 m³.
  assert.deepEqual(kinds(pileStates({ ...data, fixed })), { 1: 'over', 2: 'over' });
  assert.deepEqual(kinds(pileStates({ ...data, fixed: { ...fixed, sobreconsumo_admitido: '20' } })), { 1: 'ok', 2: 'over' });
});

test('the work length applies to piles without their own, and rounding is not a short pile', () => {
  const elements = [el('1', { longitud_diseno: null }), el('2', { longitud_diseno: 6 }), el('3', { longitud_diseno: null })];
  const sessions = [session('2026-12-01', [row('1', 11.5, 1), row('2', 6, 1), row('3', 11.996, 1)])];
  const piles = pileStates({ elements, sessions, fixed: { ...fixed, longitud_proyecto: '12' } });
  assert.deepEqual(piles.map(p => p.diseno), [12, 6, 12]);
  assert.deepEqual(kinds(piles), { 1: 'short', 2: 'ok', 3: 'ok' });
});

test('missing base data never invents a verdict', () => {
  const elements = [el('1', { longitud_diseno: null }), el('2', { longitud_diseno: null })];
  const sessions = [session('2026-12-01', [row('1', 10, 9), row('2', '', '')])];
  const none = pileStates({ elements, sessions, fixed: {} });
  assert.deepEqual(kinds(none), { 1: 'unknown', 2: 'unknown' });
  assert.deepEqual(viewerSummary(none), { counts: { ok: 0, over: 0, short: 0, both: 0, unknown: 2, pending: 0 }, total: 2, executed: 2, sinLargoProyecto: 2, sinLargoEjecutado: 1, sinDiametro: 2, sinVolumen: 1 });
  // With the diameter alone the gravel check already works.
  assert.equal(pileStates({ elements, sessions, fixed })[0].kind, 'over');
  // The diameter stored with the day wins over the configured one.
  assert.equal(pileStates({ elements, sessions: [session('2026-12-01', [row('1', 10, 9, { diametro: '1.2' })])], fixed })[0].kind, 'ok');
});

test('only closed days up to the cutoff count; unfinished piles stay pending', () => {
  const elements = [el('1'), el('2'), el('3'), el('4')];
  const sessions = [session('2026-12-01', [row('1', 10, 7)]), session('2026-12-05', [row('2', 10, 7)]), session('2026-12-02', [row('3', 10, 7)], 'abierta'),
    session('2026-12-01', [row('4', 10, 7, { terminada: false })], 'historica')];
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
