// Paralizaciones de obra registradas desde terreno. Misma regla que la web (frontend/src/utils/workStoppages.js):
// por horas dentro de un día, o por días hábiles completos; el plazo solo se suma cuando la oficina la aprueba.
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

/** Horas, jornada de referencia y días equivalentes de una paralización. Lanza un error con el dato que falta. */
export function stoppageDuration({ modalidad, fecha, fecha_hasta, hora_desde, hora_hasta }, hoursForDate = () => DEFAULT_WORKDAY_HOURS, isWorkday = stoppageWorkday) {
  const start = key(fecha);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new Error('Indica la fecha de la paralización.');
  const dayHours = date => { const h = Number(hoursForDate(date)); return h > 0 ? h : 0; };
  if (modalidad === 'horas') {
    const from = minutes(hora_desde), to = minutes(hora_hasta);
    if (!Number.isFinite(from) || !Number.isFinite(to)) throw new Error('Indica la hora de inicio y de término, por ejemplo 08:00 y 12:30.');
    if (to <= from) throw new Error('La hora de término debe ser posterior a la de inicio.');
    const horas = round2((to - from) / 60);
    const jornada = dayHours(start) || DEFAULT_WORKDAY_HOURS;
    return { horas, horas_jornada: round2(jornada), dias: round2(horas / jornada), fecha: start, fecha_hasta: start, jornadas: 1 };
  }
  const end = key(fecha_hasta) || start;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) throw new Error('Indica hasta qué día duró la paralización.');
  if (end < start) throw new Error('La fecha de término debe ser igual o posterior a la de inicio.');
  let horas = 0, jornadas = 0;
  for (let d = start, guard = 0; d <= end; d = nextDay(d)) {
    if (++guard > 366) throw new Error('Registra como máximo un año por paralización.');
    if (!isWorkday(d)) continue;
    horas += dayHours(d) || DEFAULT_WORKDAY_HOURS; jornadas += 1;
  }
  if (!jornadas) throw new Error('El rango no incluye días hábiles de la obra.');
  return { horas: round2(horas), horas_jornada: round2(horas / jornadas), dias: jornadas, fecha: start, fecha_hasta: end, jornadas };
}

export const stoppageAmount = (horas, montoHora) => round2((Number(horas) || 0) * (Number(String(montoHora ?? '').replace(',', '.')) || 0));
export const stoppageMoney = (value, moneda = 'CLP') => moneda === 'UF' ? `${number(value, 2)} UF` : `$${number(Math.round(Number(value) || 0), 0)}`;
/** "4,5 horas · 0,5 día de la jornada" o "3 días hábiles · 27 horas". */
export function stoppageDurationText(duration, modalidad) {
  const hours = `${number(duration.horas)} ${duration.horas === 1 ? 'hora' : 'horas'}`;
  if (modalidad === 'dias') return `${duration.jornadas} ${duration.jornadas === 1 ? 'día hábil' : 'días hábiles'} · ${hours}`;
  return `${hours} · ${number(duration.dias)} día de la jornada`;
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
  const hourly = form.modalidad === 'horas';
  return {
    empresa, obra_id: Number(workId), modalidad: hourly ? 'horas' : 'dias', fecha: duration.fecha, fecha_hasta: duration.fecha_hasta,
    hora_desde: hourly ? form.hora_desde : null, hora_hasta: hourly ? form.hora_hasta : null,
    horas: duration.horas, horas_jornada: duration.horas_jornada,
    alcance: form.alcance, partida_id: part ? Number(part.id) : null,
    alcance_detalle: form.alcance === 'obra' ? null : (part ? String(part.partida || '') : detail).slice(0, 200),
    responsable: form.responsable, motivo: motivo.slice(0, 120), detalle: String(form.detalle || '').trim().slice(0, 1000) || null,
    se_cobra: charged, monto_hora: charged ? rate : 0, moneda: form.moneda === 'UF' ? 'UF' : 'CLP', da_plazo: Boolean(form.da_plazo),
    estado: 'Registrada', origen: 'app', creado_por_nombre: String(author || '').slice(0, 120) || null,
  };
}
