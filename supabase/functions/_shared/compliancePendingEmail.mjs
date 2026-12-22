// Correo de cumplimiento preventivo pendiente. Quién lo recibe se decide en complianceAudience.mjs.
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = value => String(value).slice(0, 10).split('-').reverse().join('-');
const WEEKDAYS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes'];
const list = value => Array.isArray(value) ? value : [];
export const COMPLIANCE_PORTAL_URL = 'https://www.obraxis.cl/dashboard';

export function complianceDeadline(item) {
  const limit = String(item.hora_limite || '17:00').slice(0, 5);
  if (item.frecuencia === 'Semanal') return `Semanal · vencía el ${WEEKDAYS[Number(item.dia_semana) || 4]} a las ${limit}`;
  if (item.frecuencia === 'Mensual') return `Mensual · vencía el día ${item.dia_mes || 20} a las ${limit}`;
  return `Diario · vencía hoy a las ${limit}`;
}

/** Correo con el detalle. `own` es el del responsable; si no, es el resumen para la jefatura. */
export function renderCompliancePendingEmail({ company, date, name, items, own }) {
  const rows = list(items);
  if (!rows.length) return null;
  const count = `${rows.length} ${rows.length === 1 ? 'formulario preventivo pendiente' : 'formularios preventivos pendientes'}`;
  const subject = own ? `Obraxis · Tienes ${count} · ${company}` : `Obraxis · ${count} en tu equipo · ${company}`;
  const intro = own
    ? 'Estos formularios de prevención están asignados a ti y no se han completado dentro de su plazo.'
    : 'Estas personas no han completado sus formularios de prevención dentro del plazo.';
  const action = own
    ? 'Ábrelos desde “Mis cumplimientos de prevención”, en el Inicio de la web o de la aplicación. Al enviarlos quedan registrados automáticamente.'
    : 'El detalle por persona está en Prevención, Cumplimiento de Seguridad y Prevención.';
  const th = 'padding:6px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#64748b;text-align:left';
  const body = rows.map(item => `<tr style="border-top:1px solid #e2e8f0">${own ? '' : `<td style="padding:8px 10px;vertical-align:top"><strong>${esc(item.trabajador_nombre || 'Responsable')}</strong></td>`}<td style="padding:8px 10px;vertical-align:top"><strong style="color:#0f172a">${esc(item.registro_nombre)}</strong><br><span style="font-size:11px;color:#b91c1c">${esc(complianceDeadline(item))}</span></td></tr>`).join('');
  const html = `<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#17233b"><div style="background:#102b5c;color:white;padding:22px;border-radius:16px 16px 0 0"><h2 style="margin:0">${esc(own ? `Tienes ${count}` : `${count} en tu equipo`)}</h2><p style="margin:6px 0 0;color:#cbd5e1">${esc(company)} · ${day(date)}${name ? ` · Hola, ${esc(name)}` : ''}</p></div><div style="padding:22px;border:1px solid #dbe3ef;border-top:0;border-radius:0 0 16px 16px"><p>${intro}</p><table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #e2e8f0"><thead><tr style="background:#f8fafc">${own ? '' : `<th style="${th}">Responsable</th>`}<th style="${th}">Formulario</th></tr></thead><tbody>${body}</tbody></table><p style="text-align:center;margin:24px 0 16px"><a href="${COMPLIANCE_PORTAL_URL}" style="display:inline-block;padding:12px 20px;background:#1e3a8a;color:white;border-radius:8px;font-size:13px;font-weight:bold;text-decoration:none">${own ? 'Completar en Obraxis' : 'Revisar en Obraxis'}</a></p><p>${action}</p><p style="margin-top:18px;font-size:12px;color:#64748b">Se envía un aviso por formulario y periodo. No incluye respuestas ni modifica registros.</p></div></div>`;
  const text = [subject, name ? `Hola, ${name}.` : '', intro, ...rows.map(item => `- ${own ? '' : `${item.trabajador_nombre || 'Responsable'}: `}${item.registro_nombre} (${complianceDeadline(item)})`), action, COMPLIANCE_PORTAL_URL].filter(Boolean).join('\n');
  return { subject, html, text };
}
