import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { responsibleRecipients } from "./recipients.js";
import {processSpecialtyNotifications} from './specialty.ts';
import {processEquipmentPending} from './equipment.ts';
import {processFormAlerts} from './forms.ts';
import {complianceRecipients,compliancePlatformNotices,renderCompliancePendingEmail} from '../_shared/compliancePendingEmail.mjs';
import {assigneeWorks,complianceHasWork} from '../_shared/complianceWorks.mjs';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import {allocationNotices,types,holidays} from './allocations.ts';
const EVENTS = [...Object.keys(types),'avance_reporte_pendiente', 'maquinaria_reporte_pendiente', 'reportes_diarios_pendientes', 'prevencion_cumplimiento_pendiente'];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const localParts = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(value);
  const get = (type: string) => parts.find(part => part.type === type)?.value || '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
};
const asArray = (value: unknown) => Array.isArray(value) ? value : [];
const activeWork = (state: unknown) => !['inactiva', 'terminada', 'cerrada', 'finalizada'].includes(String(state || '').toLowerCase());
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char] || char));
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const suppliedSecret = req.headers.get('x-cron-secret') || '';
  const { data: cronAuthorized, error: cronAuthError } = await db.rpc('verify_internal_cron_secret', { p_secret: suppliedSecret });
  if (cronAuthError || cronAuthorized !== true) return json({ error: 'No autorizado' }, 401);
  let equipmentResult:unknown;
  let formAlertResult:unknown;
  try {formAlertResult=await processFormAlerts(db);}catch{formAlertResult={formAlertError:'No se pudieron procesar las alertas de formularios.'};}
  try {equipmentResult=await processEquipmentPending(db);}catch{equipmentResult={equipmentError:'No se pudieron procesar los pendientes por equipo.'};}
  let specialtyResult: unknown;
  try { specialtyResult=await processSpecialtyNotifications(db); } catch { specialtyResult={specialtyError:'No se pudo procesar especialidad; revisar el registro del servicio.'}; }
  const now = new Date();
  const local = localParts(now);
  const lookback = new Date(now.getTime() - 36 * 60 * 60 * 1000).toISOString();
  const { data: rules, error: ruleError } = await db.from('notificaciones_reglas').select('*').in('evento_codigo', EVENTS).eq('activa', true);
  if (ruleError) return json({ error: ruleError.message }, 500);
  const dueRules = (rules || []).filter((rule: any) => rule.evento_codigo === 'prevencion_cumplimiento_pendiente' || String(rule.hora_envio || '18:00').slice(0, 5) <= local.time);
  const results: any[] = [specialtyResult,equipmentResult,formAlertResult];

  for (const rule of dueRules) {
    try {
      if(rule.evento_codigo==='maquinaria_reporte_pendiente'){results.push({rule:rule.id,skipped:'replaced_by_equipment_obligations'});continue;}
      if(Object.hasOwn(types,rule.evento_codigo)){results.push(await allocationNotices(db,rule,local.date));continue;}
      if (rule.evento_codigo === 'prevencion_cumplimiento_pendiente') {
        results.push(await processCompliancePending(db, rule, local, now));
        continue;
      }
      const [{ data: works }, { data: users }, { data: advances }, { data: usage }, { data: legacyUsage }, { data: equipment }, { data: existing, error: historyError }, { data: mailConfig }] = await Promise.all([
        // El último día de trabajo sí cuenta. El estado administrativo puede seguir vacío.
        db.from('obras').select('id,nombre,estado').eq('empresa', rule.empresa)
          .or(`fecha_termino_real.is.null,fecha_termino_real.gte.${local.date}`),
        db.from('usuarios').select('id,usuario,nombre,correo,rol,obras').eq('empresa', rule.empresa),
        db.from('avances_produccion_partidas').select('obra_id,obra_nombre,created_at').eq('empresa', rule.empresa).gte('created_at', lookback),
        db.from('maquinaria_uso_diario').select('obra_nombre,fecha,created_at').eq('empresa', rule.empresa).gte('created_at', lookback),
        db.from('reporte_maquinaria').select('obra_nombre,created_at').gte('created_at', lookback),
        db.from('inventario_maquinaria').select('obra_nombre,estado_equipo').eq('empresa', rule.empresa),
        db.from('notificaciones_entregas').select('id,created_at,payload').eq('regla_id', rule.id).gte('created_at', lookback),
        db.from('config_empresa').select('email_sender').eq('empresa', 'Obraxis').maybeSingle()
      ]);

      if (historyError) throw historyError;
      if ((existing || []).some((item: any) => item.payload?.fecha_control === local.date || localParts(new Date(item.created_at)).date === local.date)) {
        results.push({ rule: rule.id, skipped: 'already_processed' });
        continue;
      }

      const conditions = rule.condiciones || {};
      const scope = conditions.alcance_tipo || (rule.obra_nombre ? 'seleccionadas' : 'todas');
      const selected = asArray(conditions.obras_seleccionadas);
      let names = (works || []).filter((work: any) => activeWork(work.estado)).map((work: any) => work.nombre);
      if (scope === 'seleccionadas') names = names.filter((name: string) => selected.includes(name) || name === rule.obra_nombre);
      // El alcance "asignadas" se resuelve por destinatario, nunca uniendo las obras de todos.

      const workNameById = new Map((works || []).map((work: any) => [String(work.id), work.nombre]));
      const advanceReported = new Set((advances || []).filter((item: any) => localParts(new Date(item.created_at)).date === local.date).map((item: any) => item.obra_id ? workNameById.get(String(item.obra_id)) : item.obra_nombre).filter(Boolean));
      const machineryReported = new Set([
        ...(usage || []).filter((item: any) => item.fecha === local.date || localParts(new Date(item.created_at)).date === local.date).map((item: any) => item.obra_nombre),
        ...(legacyUsage || []).filter((item: any) => localParts(new Date(item.created_at)).date === local.date).map((item: any) => item.obra_nombre)
      ]);
      const worksWithEquipment = new Set((equipment || []).filter((item: any) => item.obra_nombre && !['fuera de servicio', 'dado de baja'].includes(String(item.estado_equipo || '').toLowerCase())).map((item: any) => item.obra_nombre));
      const pendingAdvance = names.filter((name: string) => !advanceReported.has(name));
      const pendingMachinery: string[] = [];
      const hasPending = rule.evento_codigo === 'avance_reporte_pendiente' ? pendingAdvance.length > 0 : rule.evento_codigo === 'maquinaria_reporte_pendiente' ? pendingMachinery.length > 0 : pendingAdvance.length > 0 || pendingMachinery.length > 0;
      if (!hasPending) {
        results.push({ rule: rule.id, skipped: 'nothing_pending' });
        continue;
      }

      let deliveryCount = 0;
      for (const work of [...new Set([...pendingAdvance,...pendingMachinery])]) {
        const relevantAdvance = rule.evento_codigo !== 'maquinaria_reporte_pendiente' && pendingAdvance.includes(work);
        const relevantMachinery = rule.evento_codigo !== 'avance_reporte_pendiente' && pendingMachinery.includes(work);
        if (!relevantAdvance && !relevantMachinery) continue;
        const targets = responsibleRecipients(rule, users || [], work);
        const title = 'Informes pendientes · ' + work;
        const html = '<div style="font-family:Arial,sans-serif"><h2>' + escapeHtml(title) + '</h2><p>' + escapeHtml(local.date) + '</p><ul>' + (relevantAdvance ? '<li>Reporte de avance diario pendiente</li>' : '') + (relevantMachinery ? '<li>Reporte diario de maquinaria pendiente</li>' : '') + '</ul><p>Un reporte con avance cero o equipo sin uso también cumple el registro diario.</p></div>';
        const payload = { fecha_control:local.date,avance_pendiente:relevantAdvance?[work]:[],maquinaria_pendiente:relevantMachinery?[work]:[] };
        const deliveries:any[] = [];
        if(rule.canal_email) for(const recipient of (await legacyRoleEmails(db,rule,targets.emails))) {
          let state='Error', detail=null;
          try {
            const key=Deno.env.get('RESEND_API_KEY');
            if(!key)throw new Error('Resend no está configurado');
            const fingerprint = JSON.stringify([rule.empresa,work,local.date,String(recipient).trim().toLowerCase()]);
            const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint)));
            const deliveryKey = 'informes-pendientes/'+Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
            const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Idempotency-Key':deliveryKey,'Content-Type':'application/json'},body:JSON.stringify({from:`Obraxis <${mailConfig?.email_sender || 'notificaciones@obraxis.cl'}>`,to:[recipient],subject:title,html})});
            if(response.ok)state='Enviada';else detail=await response.text();
          } catch(error){detail=String(error);}
          deliveries.push({regla_id:rule.id,empresa:rule.empresa,evento_codigo:rule.evento_codigo,obra_nombre:work,canal:'Correo',destinatario:recipient,asunto:title,estado:state,error_detalle:detail,payload,programada_para:now.toISOString(),enviada_at:state==='Enviada'?now.toISOString():null});
        }
        if(rule.canal_plataforma && targets.users.length) {
          deliveries.push({regla_id:rule.id,empresa:rule.empresa,evento_codigo:rule.evento_codigo,obra_nombre:work,canal:'Plataforma',destinatario:'Roles y usuarios configurados',asunto:title,estado:'Pendiente',payload,programada_para:now.toISOString()});
        }
        if(deliveries.length){const {error}=await db.from('notificaciones_entregas').insert(deliveries);if(error)throw error;}
        deliveryCount+=deliveries.length;
      }
      results.push({rule:rule.id,pendingAdvance:pendingAdvance.length,pendingMachinery:pendingMachinery.length,deliveries:deliveryCount});
    } catch (error) {
      results.push({ rule: rule.id, error: String(error) });
    }
  }
  return json({ date: local.date, time: local.time, processed: results.length, results });
});

async function processCompliancePending(db: any, rule: any, local: { date: string; time: string }, now: Date) {
  const [{ data: assignments, error: assignmentError }, { data: users }, { data: mailConfig }] = await Promise.all([
    db.from('prevencion_cumplimiento_asignaciones').select('*').eq('empresa', rule.empresa).eq('activo', true).eq('notificar_pendiente', true),
    db.from('usuarios').select('id,nombre,correo,rol,obras').eq('empresa', rule.empresa),
    db.from('config_empresa').select('email_sender').eq('empresa', 'Obraxis').maybeSingle()
  ]);
  if (assignmentError) throw assignmentError;
  // Obras de cada responsable: sin una obra en ejecución no se exige ni se avisa. Si no se pueden leer, no se filtra.
  const { data: workRows, error: workError } = await db.from('obras').select('nombre,estado,fecha_inicio_real,fecha_termino_real').eq('empresa', rule.empresa);
  const worksByUser = workError || !users ? null : assigneeWorks(users, workRows || []);

  const today = new Date(`${local.date}T12:00:00Z`);
  const weekday = today.getUTCDay();
  const dayOfMonth = today.getUTCDate();
  const weekDue = (item: any) => { const day = new Date(today); day.setUTCDate(today.getUTCDate() + Number(item.dia_semana || 4) - (weekday || 7)); return isoDate(day); };
  const dueDayOf = (item: any) => item.frecuencia === 'Semanal' ? weekDue(item) : item.frecuencia === 'Mensual' ? `${local.date.slice(0, 8)}${String(Number(item.dia_mes || 20)).padStart(2, '0')}` : local.date;
  const due = (assignments || []).filter((item: any) => {
    // Lo que venció antes de crear la asignación no se exige.
    const created = item.created_at ? localParts(new Date(item.created_at)).date : '';
    if (created && dueDayOf(item) < created) return false;
    if (worksByUser && !complianceHasWork(worksByUser.get(Number(item.usuario_id)), local.date)) return false;
    if (String(item.hora_limite || '17:00').slice(0, 5) > local.time) return false;
    // Fuera de sus fechas de vigencia o en pausa (vacaciones, licencia) no se exige ni se avisa.
    if ((item.vigente_desde && local.date < item.vigente_desde) || (item.vigente_hasta && local.date > item.vigente_hasta)) return false;
    if (item.pausa_desde && local.date >= item.pausa_desde && (!item.pausa_hasta || local.date <= item.pausa_hasta)) return false;
    if (item.frecuencia === 'Diario') return weekday >= 1 && weekday <= 5 && !(holidays as string[]).includes(local.date);
    if (item.frecuencia === 'Semanal') return weekday >= Number(item.dia_semana || 4) && weekday <= 5;
    if (item.frecuencia === 'Mensual') return dayOfMonth >= Number(item.dia_mes || 20);
    return false;
  });
  if (!due.length) return { rule: rule.id, skipped: 'nothing_due' };

  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - Math.max(0, weekday - 1));
  const monthStart = `${local.date.slice(0, 7)}-01`;
  const earliest = isoDate(new Date(Math.min(monday.getTime(), new Date(`${monthStart}T12:00:00Z`).getTime())));
  const assignmentIds = due.map((item: any) => item.id);
  const formIds = [...new Set(due.map((item: any) => item.formulario_id).filter(Boolean))];
  const [{ data: logs }, { data: responses }, { data: existingDeliveries }] = await Promise.all([
    db.from('prevencion_cumplimiento_registros').select('asignacion_id,fecha_cumplimiento,estado').in('asignacion_id', assignmentIds).gte('fecha_cumplimiento', earliest).lte('fecha_cumplimiento', local.date),
    formIds.length ? db.from('prevencion_respuestas').select('formulario_id,inspector,created_at').in('formulario_id', formIds).gte('created_at', `${earliest}T00:00:00-04:00`) : Promise.resolve({ data: [] }),
    db.from('notificaciones_entregas').select('id,payload,created_at').eq('regla_id', rule.id).gte('created_at', new Date(now.getTime() - 40 * 86400000).toISOString())
  ]);

  const periodFor = (item: any) => item.frecuencia === 'Diario'
    ? local.date
    : item.frecuencia === 'Semanal'
      ? `S-${isoDate(monday)}`
      : `M-${local.date.slice(0, 7)}`;
  const alreadySent = new Set((existingDeliveries || []).map((entry: any) => `${entry.payload?.asignacion_id || ''}|${entry.payload?.periodo || ''}`));
  const pending = due.filter((item: any) => {
    const period = periodFor(item);
    if (alreadySent.has(`${item.id}|${period}`)) return false;
    const from = item.frecuencia === 'Diario' ? local.date : item.frecuencia === 'Semanal' ? isoDate(monday) : monthStart;
    const hasManual = (logs || []).some((log: any) => Number(log.asignacion_id) === Number(item.id) && log.estado === 'Cumple' && log.fecha_cumplimiento >= from && log.fecha_cumplimiento <= local.date);
    const assignee = String(item.trabajador_nombre || '').trim().toLowerCase();
    const hasForm = (responses || []).some((response: any) => Number(response.formulario_id) === Number(item.formulario_id) && String(response.inspector || '').trim().toLowerCase() === assignee && localParts(new Date(response.created_at)).date >= from && localParts(new Date(response.created_at)).date <= local.date);
    return !hasManual && !hasForm;
  });
  if (!pending.length) return { rule: rule.id, skipped: 'nothing_pending' };

  // Cada responsable recibe solo lo suyo; la jefatura de la regla recibe el detalle de todos.
  const recipients = complianceRecipients(pending, users || [], rule);
  const allowedEmails = new Set<string>(await legacyRoleEmails(db, rule, [...new Set([...recipients.owners.map((owner: any) => owner.email), ...recipients.supervisorEmails].filter(Boolean))]));
  const mails = [
    ...recipients.owners.filter((owner: any) => owner.email && allowedEmails.has(owner.email)).map((owner: any) => ({ to: owner.email, items: owner.items, content: renderCompliancePendingEmail({ company: rule.empresa, date: local.date, name: owner.name, items: owner.items, own: true }) })),
    ...recipients.supervisorEmails.filter((email: string) => allowedEmails.has(email)).map((email: string) => ({ to: email, items: pending, content: renderCompliancePendingEmail({ company: rule.empresa, date: local.date, name: recipients.supervisorNames.get(email) || '', items: pending, own: false }) }))
  ].filter((mail: any) => mail.content);
  const emailDeliveries: any[] = [];
  if (rule.canal_email && mails.length) {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) throw new Error('Resend no está configurado');
    for (const mail of mails) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: `Obraxis <${mailConfig?.email_sender || 'notificaciones@obraxis.cl'}>`, to: [mail.to], subject: mail.content.subject, html: mail.content.html, text: mail.content.text })
      });
      const errorDetail = response.ok ? null : await response.text();
      for (const item of mail.items) emailDeliveries.push({ item, recipient: mail.to, subject: mail.content.subject, state: response.ok ? 'Enviada' : 'Error', errorDetail });
    }
  }
  const payloadFor = (item: any) => ({ asignacion_id: item.id, formulario_id: item.formulario_id, usuario_id: item.usuario_id, periodo: periodFor(item), fecha_control: local.date });
  const deliveries = [
    ...(rule.canal_plataforma ? compliancePlatformNotices(pending, recipients).map((notice: any) => ({ regla_id: rule.id, empresa: rule.empresa, evento_codigo: rule.evento_codigo, canal: 'Plataforma', destinatario: notice.recipient, asunto: notice.subject, estado: 'Pendiente', payload: payloadFor(notice.item), programada_para: now.toISOString() })) : []),
    ...emailDeliveries.map((entry: any) => ({ regla_id: rule.id, empresa: rule.empresa, evento_codigo: rule.evento_codigo, canal: 'Correo', destinatario: entry.recipient, asunto: entry.subject, estado: entry.state, error_detalle: entry.errorDetail, payload: payloadFor(entry.item), programada_para: now.toISOString(), enviada_at: entry.state === 'Enviada' ? now.toISOString() : null }))
  ];
  if (deliveries.length) await db.from('notificaciones_entregas').insert(deliveries);
  return { rule: rule.id, pending: pending.length, deliveries: deliveries.length };
}


async function legacyRoleEmails(db:any,rule:any,emails:any[]){const {data,error}=await db.rpc('filter_legacy_notification_emails',{p_company:rule.empresa,p_code:rule.evento_codigo,p_emails:emails});if(error)throw error;return data||[];}
