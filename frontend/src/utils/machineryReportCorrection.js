import { can, MACHINERY_REPORT_CORRECT_PERMISSION } from './permissionsCatalog.js';

export function canCorrectMachineryReport(user, report, permissions = user?.permisos || {}) {
  return Boolean(!user?._rolePreview && user?.empresa && report?.id && user.empresa === report.empresa
    && can(user, permissions, MACHINERY_REPORT_CORRECT_PERMISSION));
}

const number = value => {
  const text = String(value ?? '').trim().replace(',', '.');
  return text === '' || !Number.isFinite(Number(text)) ? null : Number(text);
};
const order = record => `${record.fecha || ''}|${record.created_at || ''}`;

// Readings of the reports right before and after this one by date: the values a correction should match.
export function neighbourReadings(report, reports = []) {
  const sorted = reports.filter(item => item.id !== report.id && String(item.equipo_id) === String(report.equipo_id))
    .sort((a, b) => order(a).localeCompare(order(b)));
  const previous = sorted.filter(item => order(item) < order(report)).pop() || null;
  const next = sorted.find(item => order(item) > order(report)) || null;
  return { previous, next };
}

export function validateCorrection(report, form) {
  const initial = number(form.horometro_inicial), final = number(form.horometro_final);
  const isKm = report.reporte_datos?.unidad === 'km';
  const hours = isKm ? number(form.horas_trabajadas) : (initial === null || final === null ? null : final - initial);
  if (initial === null || final === null || initial < 0) return { error: 'Ingresa lecturas válidas.' };
  if (final < initial) return { error: 'La lectura final no puede ser menor que la inicial.' };
  if (hours === null || hours < 0 || hours > 24) return { error: 'Las horas del día deben quedar entre 0 y 24.' };
  const reason = String(form.motivo || '').trim();
  if (reason.length < 5) return { error: 'Indica el motivo de la corrección.' };
  if (initial === Number(report.horometro_inicial) && final === Number(report.horometro_final) && hours === Number(report.horas_trabajadas)) return { error: 'No hay cambios que guardar.' };
  return { initial, final, hours, reason };
}

export async function correctMachineryReport(client, user, report, form, permissions = user?.permisos || {}) {
  if (!canCorrectMachineryReport(user, report, permissions)) throw new Error('No tienes permiso para corregir reportes de maquinaria de esta empresa.');
  const checked = validateCorrection(report, form);
  if (checked.error) throw new Error(checked.error);
  const { data, error } = await client.rpc('corregir_reporte_maquinaria', { p_id: report.id, p_datos: {
    horometro_inicial: checked.initial, horometro_final: checked.final, horas_trabajadas: checked.hours, motivo: checked.reason,
    anterior_inicial: report.horometro_inicial, anterior_final: report.horometro_final,
  } });
  if (error) throw new Error(error.message || 'No se guardó la corrección.');
  if (!data?.ok) throw new Error('No se guardó la corrección. Actualiza el historial.');
  return data;
}
