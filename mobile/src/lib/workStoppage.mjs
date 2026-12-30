// Paralizaciones de obra registradas desde terreno. Misma regla que la web (frontend/src/utils/workStoppages.js):
// un tramo desde (fecha y hora) hasta (fecha y hora) del que solo cuentan las horas de la jornada de la obra;
// el plazo solo se suma cuando la oficina la aprueba.
import { COMPLIANCE_HOLIDAYS } from './compliance.mjs';

export const STOPPAGE_RESPONSIBLES = ['Mandante', 'Propio', 'Clima / fuerza mayor', 'Tercero'];
export const STOPPAGE_REASONS = ['Falta entrega de terreno', 'Orden de detención del mandante o ITO', 'Interferencia no informada', 'Falta de definición o planos', 'Lluvia / clima', 'Falta de material', 'Falta de personal', 'Falla de equipo', 'Paro o bloqueo de terceros', 'Otro'];
export const STOPPAGE_SCOPES = [['obra', 'Toda la obra'], ['partida', 'Una partida'], ['cuadrilla', 'Una cuadrilla'], ['equipo', 'Un equipo']];
export const DEFAULT_WORKDAY_HOURS = 9;

const key = value => String(value || '').slice(0, 10);
const nextDay = date => new Date(Date.parse(`${date}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
const round2 = value => Math.round((Number(value) || 0) * 100) / 100;
const minutes = value => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const number = (value, digits = 2) => (Number(value) || 0).toLocaleString('es-CL', { maximumFractionDigits: digits });

/** Lunes a viernes que no sea feriado: los días en que la obra trabaja. */
export const stoppageWorkday = (date, holidays = COMPLIANCE_HOLIDAYS) => {
  const weekday = new Date(`${key(date)}T12:00:00Z`).getUTCDay();
  return weekday >= 1 && weekday <= 5 && !holidays.includes(key(date));
};

/** Deja escribir la hora solo con números: "830" pasa a "8:30" y "0830" a "08:30". */
export function timeInput(text) {
  const digits = String(text || '').replace(/\D/g, '').slice(0, 4);
  return digits.length <= 2 ? digits : `${digits.slice(0, digits.length - 2)}:${digits.slice(-2)}`;
}
/** Completa la hora al salir del campo: "8" o "8:30" pasan a "08:00" y "08:30". Devuelve '' si no es una hora. */
export function normalizeTime(text) {
  const m = /^(\d{1,2})(?::?(\d{2}))?$/.exec(String(text || '').trim());
  if (!m) return '';
  const h = Number(m[1]), min = Number(m[2] || 0);
  return h > 23 || min > 59 ? '' : `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const hhmm = value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
const windowHours = w => (w.end - w.start - (w.breakEnd > w.breakStart ? w.breakEnd - w.breakStart : 0)) / 60;

/** Jornada de 08:00 con una hora de colación a las 13:00, para obras sin horario semanal configurado. */
export function defaultWorkWindow(hours = DEFAULT_WORKDAY_HOURS) {
  const total = Math.round((Number(hours) > 0 ? Number(hours) : DEFAULT_WORKDAY_HOURS) * 60);
  return total > 300 ? { start: 480, end: 540 + total, breakStart: 780, breakEnd: 840 } : { start: 480, end: 480 + total, breakStart: 0, breakEnd: 0 };
}

/**
 * Jornada de la obra por fecha: date => { start, end, breakStart, breakEnd } en minutos, o null si ese día no se trabaja.
 * scheduleFor(date) entrega el día del horario semanal de la obra o null si no lo tiene configurado; en ese caso se
 * usa la jornada ordinaria en los días hábiles. Misma regla que la web.
 */
export function workWindowFor(scheduleFor = () => null, isWorkday = stoppageWorkday, ordinaryHours = DEFAULT_WORKDAY_HOURS) {
  return date => {
    const day = scheduleFor(date);
    if (!day) return isWorkday(date) ? defaultWorkWindow(ordinaryHours) : null;
    const weekday = new Date(`${key(date)}T12:00:00Z`).getUTCDay();
    // Un feriado no se trabaja aunque el horario semanal marque ese día de la semana.
    if (!day.active || (weekday >= 1 && weekday <= 5 && !isWorkday(date))) return null;
    const start = minutes(day.start), end = minutes(day.end);
    if (!(end > start)) return null;
    const breakStart = minutes(day.breakStart), breakEnd = minutes(day.breakEnd);
    return breakEnd > breakStart ? { start, end, breakStart, breakEnd } : { start, end, breakStart: 0, breakEnd: 0 };
  };
}
export const workWindowLabel = w => w ? `${hhmm(w.start)} a ${hhmm(w.end)}${w.breakEnd > w.breakStart ? `, colación ${hhmm(w.breakStart)} a ${hhmm(w.breakEnd)}` : ''}` : '';
export const workWindowBounds = w => w ? { start: hhmm(w.start), end: hhmm(w.end) } : { start: '08:00', end: '18:00' };

/**
 * Horas y días equivalentes de una paralización, desde (fecha y hora) hasta (fecha y hora). Solo cuentan las horas
 * dentro de la jornada de la obra de cada día, sin la colación. Lanza un error con el dato que falta.
 */
export function stoppageDuration({ fecha, fecha_hasta, hora_desde, hora_hasta }, windowForDate = workWindowFor()) {
  const start = key(fecha), end = key(fecha_hasta) || start;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('Indica la fecha de inicio de la paralización.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) throw new Error('Indica la fecha de término de la paralización.');
  const from = minutes(hora_desde), to = minutes(hora_hasta);
  if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('Indica la hora de inicio y de término, por ejemplo 08:00 y 12:30.');
  if (end < start || (end === start && to <= from)) throw new Error('El término debe ser posterior al inicio.');
  let horas = 0, exact = 0, jornadas = 0;
  for (let d = start, guard = 0; d <= end; d = nextDay(d)) {
    if (++guard > 366) throw new Error('Registra como máximo un año por paralización.');
    const w = windowForDate(d);
    if (!w) continue;
    const a = d === start ? from : 0, b = d === end ? to : 1440;
    const worked = (overlap(a, b, w.start, w.end) - overlap(a, b, w.breakStart, w.breakEnd)) / 60, dayHours = windowHours(w);
    if (worked > 1e-6 && dayHours > 0) { horas += worked; exact += Math.min(1, worked / dayHours); jornadas += 1; }
  }
  horas = round2(horas);
  if (!(horas > 0)) throw new Error('Ese tramo queda fuera de la jornada de la obra: no hay horas de trabajo paralizadas.');
  // dias_equivalentes se calcula en la base como horas / horas_jornada: se guarda la jornada que reproduce estos días.
  const horas_jornada = Math.min(24, round2(horas / Math.max(exact, 0.01)));
  return { modalidad: start === end ? 'horas' : 'dias', horas, horas_jornada, dias: round2(horas / horas_jornada), fecha: start, fecha_hasta: end, hora_desde: hhmm(from), hora_hasta: hhmm(to), jornadas };
}

export const stoppageAmount = (horas, montoHora) => round2((Number(horas) || 0) * (Number(String(montoHora ?? '').replace(',', '.')) || 0));
export const stoppageMoney = (value, moneda = 'CLP') => moneda === 'UF' ? `${number(value, 2)} UF` : `$${number(Math.round(Number(value) || 0), 0)}`;
/** "4,5 horas de jornada, equivalen a 0,5 día" o "7 horas de jornada en 2 días de trabajo, equivalen a 0,78 día". */
export function stoppageDurationText(duration) {
  const hours = `${number(duration.horas)} ${duration.horas === 1 ? 'hora' : 'horas'} de jornada`;
  return `${hours}${duration.jornadas > 1 ? ` en ${duration.jornadas} días de trabajo` : ''}, equivalen a ${number(duration.dias)} ${duration.dias > 1 ? 'días' : 'día'}`;
}

/** Plazo que suma al aprobarse: "0,5 día", "3 días". */
export const stoppageDaysText = duration => `${number(duration.dias)} ${duration.dias > 1 ? 'días' : 'día'}`;

/**
 * Fila lista para guardar en obra_paralizaciones. Queda como "Registrada": presentarla y aprobarla se hace en la
 * Bitácora de Obra de la web. Lanza un error con lo que falta completar.
 */
export function stoppagePayload({ form, duration, empresa, workId, author, parts = [] }) {
  const motivo = String((form.motivo === 'Otro' ? form.motivo_otro : form.motivo) || '').trim();
  if (!motivo) throw new Error('Describe el motivo de la paralización.');
  const part = form.alcance === 'partida' ? parts.find(p => String(p.id) === String(form.partida_id)) : null;
  if (form.alcance === 'partida' && !part) throw new Error('Elige la partida paralizada.');
  const detail = String(form.alcance_detalle || '').trim();
  if ((form.alcance === 'cuadrilla' || form.alcance === 'equipo') && !detail) throw new Error(form.alcance === 'equipo' ? 'Indica el equipo paralizado.' : 'Indica la cuadrilla paralizada.');
  const charged = Boolean(form.se_cobra) && form.responsable === 'Mandante';
  const rate = Number(String(form.monto_hora ?? '').replace(',', '.'));
  if (charged && !(rate > 0)) throw new Error('Indica el monto por hora a cobrar.');
  return {
    empresa, obra_id: Number(workId), modalidad: duration.modalidad, fecha: duration.fecha, fecha_hasta: duration.fecha_hasta,
    hora_desde: duration.hora_desde, hora_hasta: duration.hora_hasta,
    horas: duration.horas, horas_jornada: duration.horas_jornada,
    alcance: form.alcance, partida_id: part ? Number(part.id) : null,
    alcance_detalle: form.alcance === 'obra' ? null : (part ? String(part.partida || '') : detail).slice(0, 200),
    responsable: form.responsable, motivo: motivo.slice(0, 120), detalle: String(form.detalle || '').trim().slice(0, 1000) || null,
    se_cobra: charged, monto_hora: charged ? rate : 0, moneda: form.moneda === 'UF' ? 'UF' : 'CLP', da_plazo: Boolean(form.da_plazo),
    estado: 'Registrada', origen: 'app', creado_por_nombre: String(author || '').slice(0, 120) || null,
  };
}
