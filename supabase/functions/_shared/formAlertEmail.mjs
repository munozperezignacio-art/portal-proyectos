import {renderEnexPendingEmail} from './enexPendingEmail.mjs';
export const escapeAlert=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderAlertDetails(alerts=[]){
 const esc=escapeAlert;
 const sorted=[...alerts].sort((a,b)=>String(a.obra).localeCompare(String(b.obra),'es')||String(a.equipment||'').localeCompare(String(b.equipment||''),'es',{numeric:true})||String(a.form).localeCompare(String(b.form),'es')||String(a.received_at).localeCompare(String(b.received_at)));
 return sorted.map(a=>'<section style="margin:18px 0;border:1px solid #cbd5e1;border-radius:10px;padding:14px"><strong>'+esc(a.obra)+(a.equipment?' · '+esc(a.equipment):'')+'</strong><h3 style="font-size:14px">'+esc(a.form)+'</h3><p style="font-size:12px;color:#64748b">'+esc(a.informant)+' · '+esc(new Date(a.received_at).toLocaleString('es-CL',{timeZone:'America/Santiago'}))+'</p><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f1f5f9;text-align:left"><th style="padding:8px">Pregunta</th><th style="padding:8px">Respuesta marcada</th></tr></thead><tbody>'+(a.matches||[]).map(m=>'<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0">'+esc(m.question)+'</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;font-weight:bold">'+esc(m.answer)+'</td></tr>').join('')+'</tbody></table></section>').join('');
}
export function alertPlainText(alerts=[]){return alerts.map(a=>[a.obra,a.equipment,a.form,a.informant,...(a.matches||[]).map(m=>m.question+': '+m.answer)].filter(Boolean).join(' · ')).join('\n');}
export function renderFormAlertEmail(summary,branding=null){
 const alerts=summary.alerts||[];if(!alerts.length)return null;
 const esc=escapeAlert,subject='Obraxis · Alertas de formularios · '+summary.company+' · '+summary.record_day;
 const base=renderEnexPendingEmail({company:summary.company,name:summary.name,count:alerts.length,vehicles:[],oldest:summary.record_day,day:summary.day},branding);
 const start=base.html.indexOf('  <div style="border-bottom:'),end=base.html.indexOf('\n </div>\n <p style="max-width:650px',start);
 if(start<0||end<0)throw Error('Revisar plantilla base del correo');
 const inner='<h2 style="color:#1e3a8a">Alertas de formularios</h2><p>Hola, '+esc(summary.name)+'.</p><p>Registros enviados el '+esc(summary.record_day)+'. Resumen diario de las 10:00 de Chile.</p><p><strong>'+alerts.length+' registros con respuestas marcadas para notificar.</strong></p>'+renderAlertDetails(alerts)+'<p><a href="https://www.obraxis.cl/dashboard?modulo=formularios">Revisar registros en Obraxis</a></p><p style="font-size:11px;color:#64748b">Solo se incluyen los formularios y obras habilitados para tu rol. Maquinaria se informa en el resumen de las 11:00. Los registros sin sincronizar no están disponibles en el servidor.</p>';
 return {...base,subject,html:(base.html.slice(0,start)+inner+base.html.slice(end)).replace(/<title>.*?<\/title>/,'<title>'+esc(subject)+'</title>'),text:subject+'\n'+alertPlainText(alerts)};
}
