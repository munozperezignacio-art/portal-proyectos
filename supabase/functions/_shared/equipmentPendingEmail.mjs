import {renderEnexPendingEmail} from './enexPendingEmail.mjs';
import {renderAlertDetails,alertPlainText} from './formAlertEmail.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=value=>String(value).slice(0,10).split('-').reverse().join('-');

export function renderEquipmentPendingEmail(summary,branding=null) {
 const items=summary.items||[];
 const alerts=summary.alerts||[];
 if(!items.length&&!alerts.length)return null;
 const groups=new Map();
 for(const item of items){const key=JSON.stringify([item.obra_id,item.equipo_id,item.clase]);const group=groups.get(key)||{...item,dates:new Set()};group.dates.add(item.fecha);groups.set(key,group);}
 const rows=[...groups.values()].sort((a,b)=>a.obra.localeCompare(b.obra,'es')||a.codigo.localeCompare(b.codigo,'es',{numeric:true})||a.clase.localeCompare(b.clase));
 const reports=items.filter(i=>i.clase==='Reporte').length,checklists=items.filter(i=>i.clase==='Checklist').length;
 const counts=`${reports} ${reports===1?'reporte pendiente':'reportes pendientes'} · ${checklists} ${checklists===1?'checklist pendiente':'checklists pendientes'}`;
 const subject=`Obraxis · Pendientes y alertas de equipos · ${summary.company} · ${date(summary.day)}`;
 // Reuse the existing company header, logo attachment, card and footer.
 const base=renderEnexPendingEmail({company:summary.company,name:summary.name,count:items.length+alerts.length,vehicles:[],oldest:items.map(i=>i.fecha).sort()[0]||summary.day,day:summary.day},branding);
 const scope=summary.scope==='company'?'Resumen de todas las obras de tu empresa.':'Solo las obras asignadas a tu usuario, según la configuración de notificaciones de tu rol.';
 const detail=rows.map(r=>`<tr style="border-bottom:1px solid #e2e8f0"><td style="padding:10px"><strong>${esc(r.obra)}</strong><br><span style="color:#64748b">${esc(r.codigo)} · ${esc(r.equipo)}</span></td><td style="padding:10px">${esc(r.clase)}</td><td style="padding:10px">${[...r.dates].sort().map(date).join(', ')}</td></tr>`).join('');
 const inner=`<div style="border-bottom:2px solid #1e3a8a;padding-bottom:16px;margin-bottom:20px"><span style="font-size:11px;font-weight:bold;color:#1e3a8a;text-transform:uppercase">${esc(summary.company)} • Maquinaria</span><h2 style="color:#0f172a;margin:6px 0;font-size:22px">Reportes y checklists pendientes</h2><p style="color:#64748b;font-size:13px">${date(summary.day)} · Revisión diaria de las 11:00 de Chile</p></div>
 <p style="font-size:14px">Hola, ${esc(summary.name)}.</p><div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:16px;font-size:14px"><strong>${counts}</strong><p style="margin-bottom:0;color:#475569">${scope}</p></div>
 <p style="font-size:13px;line-height:1.7;color:#334155">Reportes: <strong>ayer y días anteriores</strong>.<br>Checklists: <strong>hoy y días anteriores</strong>.<br>Solo se incluyen las obligaciones seleccionadas para cada equipo durante su asignación a obra.</p>
 <table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#1e3a8a;color:white;text-align:left"><th style="padding:10px">Obra / equipo</th><th style="padding:10px">Pendiente</th><th style="padding:10px">Fechas sin registro</th></tr></thead><tbody>${detail}</tbody></table>
 <p style="text-align:center;margin:28px 0"><a href="https://www.obraxis.cl/dashboard?modulo=maquinaria" style="display:inline-block;padding:12px 20px;background:#1e3a8a;color:white;border-radius:8px;font-size:13px;font-weight:bold;text-decoration:none">Revisar en Obraxis</a></p><p style="font-size:11px;color:#64748b;line-height:1.7">Recibirás como máximo un resumen diario mientras existan pendientes. Un reporte de cero horas también cumple. Los registros sin sincronizar aún no aparecen en el servidor. Si ya resolviste los pendientes después del envío, no necesitas repetirlos.</p>`;
 const start=base.html.indexOf('  <div style="border-bottom:'),end=base.html.indexOf('\n </div>\n <p style="max-width:650px',start);
 if(start<0||end<0)throw Error('La plantilla base del correo cambió; revisar antes de enviar.');
 const alertSection=alerts.length?'<h2 style="color:#1e3a8a;font-size:18px">Respuestas marcadas para notificar</h2><p style="font-size:12px">Alertas acumuladas desde las 11:00 del día laboral anterior hasta las 11:00 de hoy, según el calendario de cada obra (hora de Chile).</p>'+renderAlertDetails(alerts):'';
 const html=(base.html.slice(0,start)+inner+alertSection+base.html.slice(end)).replace(/<title>.*?<\/title>/,`<title>${esc(subject)}</title>`);
 const text=[subject,`Hola, ${summary.name}.`,scope,counts,...rows.map(r=>`${r.obra} · ${r.codigo} · ${r.clase}: ${[...r.dates].sort().map(date).join(', ')}`),'Reportes hasta ayer; checklists hasta hoy. Solo obligaciones seleccionadas.','https://www.obraxis.cl/dashboard?modulo=maquinaria'].join('\n\n');
 return {subject,html,text:text+'\n'+alertPlainText(alerts),...(base.attachments?{attachments:base.attachments}:{})};
}
