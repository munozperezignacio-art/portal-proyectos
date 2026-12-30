// Progress viewer of a pile specialty: what each pile looks like on the plan (2D) and in depth (3D).
// Pure functions only, so the classification and the 3D projection are covered by unit tests.
const clean = value => String(value ?? '').trim();
const number = value => { const n = Number(clean(value).replace(',', '.')); return clean(value) !== '' && Number.isFinite(n) ? n : null; };
const positive = value => { const n = number(value); return n > 0 ? n : null; };
// Executed lengths are typed with two decimals: half a centimetre is not a shorter pile.
const LENGTH_SLACK = 0.005;

// Base data of one work (Calidad → Pilas de grava → Configurar → Datos de los protocolos).
export function viewerSettings(fixed = {}) {
  return { diametro: positive(fixed?.diametro), longitud: positive(fixed?.longitud_proyecto) };
}

// Acceptance criteria of the specialty, the same for every work of the company (Calidad → Configuración
// de especialidades). Compacted gravel takes more volume than the hole: expected = geometric × factor,
// and a pile conforms while its gravel stays between −inferior % and +superior % of the expected volume.
const percent = value => { const n = number(value); return n != null && n >= 0 ? n : 0; };
export function gravelCriteria(datos = {}) {
  return { factor: positive(datos?.factor_compactacion) ?? 1, inferior: Math.min(100, percent(datos?.tolerancia_inferior)), superior: percent(datos?.tolerancia_superior) };
}
// A work may override any of the three values (Calidad global → Especialidades → Configurar → Criterios de
// aceptación); a blank one falls back to the company's.
export const CRITERIA_KEYS = ['factor_compactacion', 'tolerancia_inferior', 'tolerancia_superior'];
export function workCriteria(company = {}, fixed = {}) {
  return Object.fromEntries(CRITERIA_KEYS.map(key => [key, clean(fixed?.[key]) !== '' ? fixed[key] : company?.[key]]));
}
export function criteriaIssue(draft = {}) {
  const text = key => clean(draft[key]), factor = number(draft.factor_compactacion);
  if (text('factor_compactacion') && !(factor > 0)) return 'El factor de compactación debe ser un número mayor que cero, por ejemplo 1,3.';
  for (const [key, label] of [['tolerancia_inferior', 'hacia abajo'], ['tolerancia_superior', 'hacia arriba']]) {
    const n = number(draft[key]);
    if (text(key) && !(n != null && n >= 0)) return `La tolerancia ${label} debe ser un porcentaje igual o mayor que cero.`;
    if (key === 'tolerancia_inferior' && n > 100) return 'La tolerancia hacia abajo no puede superar 100 %.';
  }
  return '';
}

export const VIEWER_KINDS = {
  pending: { label: 'Por ejecutar', fill: '#ffffff', stroke: '#1e3a8a', text: '#1e3a8a' },
  ok: { label: 'Conforme', fill: '#10b981', stroke: '#047857', text: '#ffffff' },
  over: { label: 'Más grava que el rango', fill: '#f59e0b', stroke: '#b45309', text: '#451a03' },
  under: { label: 'Menos grava que el rango', fill: '#0ea5e9', stroke: '#0369a1', text: '#ffffff' },
  short: { label: 'Largo inferior al de proyecto', fill: '#ef4444', stroke: '#991b1b', text: '#ffffff' },
  both: { label: 'Largo inferior y grava fuera de rango', fill: '#7c3aed', stroke: '#4c1d95', text: '#ffffff' },
  unknown: { label: 'Ejecutada sin datos para evaluar', fill: '#94a3b8', stroke: '#475569', text: '#ffffff' },
};
export const VIEWER_ORDER = ['ok', 'over', 'under', 'short', 'both', 'unknown', 'pending'];
// Piles that need a look: everything executed that did not come out as designed.
export const isFlagged = pile => ['over', 'under', 'short', 'both'].includes(pile.kind);

// One entry per pile of the catalogue, as it stood on `cutoff` (closed days only: an open day is not progress yet).
// - geometrico: π·d²/4 × executed length (design length when the executed one is missing).
// - esperado: geometric × compaction factor; [minimo, maximo] is the accepted range around it.
// - short: executed length below the project length (the pile's own, else the work default).
export function pileStates({ elements = [], sessions = [], fixed = {}, criteria = {}, cutoff = '' }) {
  const cfg = viewerSettings(fixed), rule = gravelCriteria(criteria), done = new Map();
  for (const session of [...sessions].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
    if (!['cerrada', 'historica'].includes(session.estado) || (cutoff && session.fecha > cutoff)) continue;
    for (const row of session.datos?.pilas || []) if (row.terminada) done.set(row.element_id, { ...row, fecha: session.fecha });
  }
  return elements.map(element => {
    const diseno = positive(element.longitud_diseno) ?? cfg.longitud, row = done.get(element.id);
    const base = { ...element, frente: element.frente || 'Sin frente', diseno };
    const blank = { longitud: null, volumen: null, geometrico: null, esperado: null, minimo: null, maximo: null, desvio: null, faltante: null };
    if (!row) return { ...base, ...blank, executed: false, kind: 'pending', fecha: null, diametro: cfg.diametro };
    const longitud = positive(row.longitud), volumen = positive(row.volumen), diametro = positive(row.diametro) ?? cfg.diametro;
    const length = longitud ?? diseno;
    const geometrico = diametro && length ? Math.PI * diametro * diametro / 4 * length : null;
    const esperado = geometrico ? geometrico * rule.factor : null;
    const minimo = esperado ? esperado * (1 - rule.inferior / 100) : null, maximo = esperado ? esperado * (1 + rule.superior / 100) : null;
    const judged = volumen != null && esperado != null;
    const over = judged && volumen > maximo * (1 + 1e-9), under = judged && volumen < minimo * (1 - 1e-9);
    const comparable = longitud != null && diseno != null, short = comparable && longitud < diseno - LENGTH_SLACK;
    const kind = short && (over || under) ? 'both' : over ? 'over' : under ? 'under' : short ? 'short' : !judged && !comparable ? 'unknown' : 'ok';
    return { ...base, executed: true, kind, fecha: row.fecha, longitud, volumen, diametro, geometrico, esperado, minimo, maximo,
      desvio: judged ? volumen / esperado - 1 : null, gravel: over ? 'over' : under ? 'under' : judged ? 'ok' : null, faltante: short ? diseno - longitud : null };
  });
}

const mix = (a, b, t) => Math.round(a + (b - a) * t);

// --- Scales ----------------------------------------------------------------------------------
// Picking a flag in the key paints only its piles, light to dark by how far each one is from what was
// accepted: gravel as a percentage over or under the expected volume, length as metres missing.
const SCALES = {
  over: { from: [253, 230, 138], to: [154, 52, 18], unit: '%', digits: 1, title: 'Grava sobre lo esperado', value: p => p.gravel === 'over' ? p.desvio * 100 : null },
  under: { from: [186, 230, 253], to: [12, 74, 110], unit: '%', digits: 1, title: 'Grava bajo lo esperado', value: p => p.gravel === 'under' ? -p.desvio * 100 : null },
  short: { from: [254, 202, 202], to: [127, 29, 29], unit: 'm', digits: 2, title: 'Largo que faltó', value: p => p.faltante > 0 ? p.faltante : null },
};
export const SCALE_KINDS = Object.keys(SCALES);
export const scaleValue = (pile, kind) => SCALES[kind]?.value(pile) ?? null;
export function scaleInfo(piles, kind) {
  const scale = SCALES[kind];
  if (!scale) return null;
  const values = piles.map(p => scale.value(p)).filter(v => v != null);
  return { kind, title: scale.title, unit: scale.unit, digits: scale.digits, count: values.length, min: values.length ? Math.min(...values) : null, max: values.length ? Math.max(...values) : null };
}
export function scaleColor(kind, value, min, max) {
  const { from, to } = SCALES[kind], t = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 1;
  return { fill: `rgb(${from.map((c, i) => mix(c, to[i], t)).join(',')})`, stroke: `rgb(${to.map(c => Math.round(c * 0.8)).join(',')})`, text: t > 0.5 ? '#ffffff' : '#1e293b' };
}

export function viewerSummary(piles) {
  const counts = Object.fromEntries(VIEWER_ORDER.map(kind => [kind, 0]));
  for (const pile of piles) counts[pile.kind] += 1;
  const executed = piles.filter(p => p.executed);
  return { counts, total: piles.length, executed: executed.length,
    sinLargoProyecto: executed.filter(p => p.diseno == null).length, sinLargoEjecutado: executed.filter(p => p.longitud == null).length,
    sinDiametro: executed.filter(p => p.diametro == null).length, sinVolumen: executed.filter(p => p.volumen == null).length };
}

// Sequential scale for "colour by depth": light = shallow, dark = deep.
export function depthColor(length, min, max) {
  if (length == null) return VIEWER_KINDS.unknown;
  const t = max > min ? Math.min(1, Math.max(0, (length - min) / (max - min))) : 1;
  const rgb = [mix(191, 30, t), mix(219, 58, t), mix(254, 138, t)];
  return { fill: `rgb(${rgb.join(',')})`, stroke: '#1e3a8a', text: t > 0.45 ? '#ffffff' : '#1e3a8a' };
}
export function depthRange(piles) {
  const lengths = piles.filter(p => p.executed && p.longitud != null).map(p => p.longitud);
  return lengths.length ? { min: Math.min(...lengths), max: Math.max(...lengths) } : null;
}

// --- 3D ---------------------------------------------------------------------------------------
// Orthographic camera orbiting the field. yaw turns it around the vertical axis; pitch is its height
// above the horizon (π/2 = plan view, 0 = looking from the side). z is depth: 0 at ground, negative down.
export const PITCH_MIN = 0.06, PITCH_MAX = Math.PI / 2;
export const clampPitch = pitch => Math.min(PITCH_MAX, Math.max(PITCH_MIN, pitch));

export function scene3d(piles, { yaw = -0.6, pitch = 0.62, zoom = 1, width = 600, height = 400, vscale = 1, panX = 0, panY = 0 } = {}) {
  const usable = piles.filter(p => Number.isFinite(Number(p.este)) && Number.isFinite(Number(p.norte)) && p.este != null && p.norte != null);
  if (!usable.length) return null;
  const xs = usable.map(p => Number(p.este)), ys = usable.map(p => Number(p.norte));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, margin = 1.5;
  const hx = (maxX - minX) / 2 + margin, hy = (maxY - minY) / 2 + margin;
  const depth = Math.max(0, ...usable.map(p => Math.max(p.longitud || 0, p.diseno || 0)));
  const D = depth * vscale, R = Math.hypot(hx, hy);
  // The scale does not depend on the angle, so the field keeps its size while it turns.
  // The side margin leaves room for the depth ruler.
  const s = zoom * Math.min((width - 110) / (2 * R), (height - 48) / Math.hypot(2 * R, D));
  const sinY = Math.sin(yaw), cosY = Math.cos(yaw), sinP = Math.sin(pitch), cosP = Math.cos(pitch);
  const project = (x, y, z) => {
    const xr = x * cosY - y * sinY, yr = x * sinY + y * cosY;
    return { X: width / 2 + panX + xr * s, Y: height / 2 + panY - (yr * sinP + (z * vscale + D / 2) * cosP) * s, far: yr };
  };
  const items = usable.map(p => {
    const x = Number(p.este) - cx, y = Number(p.norte) - cy, top = project(x, y, 0);
    const rx = Math.max(1.1, (p.diametro || 0.8) / 2 * s);
    return { pile: p, X: top.X, top: top.Y, far: top.far, rx, ry: rx * sinP,
      bottom: p.executed && p.longitud ? project(x, y, -p.longitud).Y : null,
      design: p.diseno ? project(x, y, -p.diseno).Y : null };
  }).sort((a, b) => b.far - a.far);
  const corners = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
  return { items, depth, scale: s, project,
    ground: corners.map(([x, y]) => project(x, y, 0)), floor: corners.map(([x, y]) => project(x, y, -depth)),
    north: (() => { const a = project(0, 0, 0), b = project(0, 1, 0), n = Math.hypot(b.X - a.X, b.Y - a.Y) || 1; return { x: (b.X - a.X) / n, y: (b.Y - a.Y) / n, flat: n / s }; })() };
}

// The pile under a screen point; the nearest to the camera wins when several overlap.
export function pick3d(scene, x, y, slack = 3) {
  if (!scene) return null;
  for (let i = scene.items.length - 1; i >= 0; i--) {
    const item = scene.items[i], rx = item.rx + slack, ry = item.ry + slack;
    const dx = (x - item.X) / rx, dy = (y - item.top) / ry;
    if (dx * dx + dy * dy <= 1) return item.pile;
    const end = Math.max(item.bottom ?? item.top, item.pile.executed ? item.top : item.design ?? item.top);
    if (Math.abs(x - item.X) <= rx && y >= item.top && y <= end + ry) return item.pile;
  }
  return null;
}

// Round steps for the depth ruler (1, 2, 5, 10… m).
export function depthTicks(depth, target = 5) {
  if (!(depth > 0)) return [];
  const raw = depth / target, pow = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map(m => m * pow).find(v => v >= raw);
  const ticks = [];
  for (let v = step; v <= depth + 1e-9; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}
