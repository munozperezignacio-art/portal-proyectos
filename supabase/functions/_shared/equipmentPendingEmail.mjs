import {renderEnexPendingEmail} from './enexPendingEmail.mjs';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=value=>String(value).slice(0,10).split('-').reverse().join('-');

export function renderEquipmentPendingEmail(summary,branding=null) {
 const items=summary.items||[];
 const alerts=summary.alerts||[];
 if(!items.length&&!alerts.length)return null;
 // Un equipo por fila y una obra por bloque: el correo no crece con cada día sin registro.
 const works=new Map();
 for(const item of items){
  const work=works.get(item.obra_id)||{obra:item.obra,equipment:new Map()};works.set(item.obra_id,work);
  const unit=work.equipment.get(item.equipo_id)||{codigo:item.codigo,equipo:item.equipo,Reporte:new Set(),Checklist:new Set()};work.equipment.set(item.equipo_id,unit);
  (unit[item.clase]||(unit[item.clase]=new Set())).add(item.fecha);
 }
 const sections=[...works.values()].sort((a,b)=>String(a.obra).localeCompare(String(b.obra),'es')).map(w=>({obra:w.obra,rows:[...w.equipment.values()].sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo),'es',{numeric:true}))}));
 const equipmentCount=sections.reduce((n,w)=>n+w.rows.length,0);
 const reports=items.filter(i=>i.clase==='Reporte').length,checklists=items.filter(i=>i.clase==='Checklist').length;
 const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
 const counts=`${plural(equipmentCount,'equipo','equipos')} con pendientes en ${plural(sections.length,'obra','obras')}`;
 const totals=`${plural(reports,'reporte','reportes')} · ${plural(checklists,'checklist','checklists')}`;
 // Hasta 3 fechas se listan; con más se resume en cantidad y rango.
 const short=value=>date(value).slice(0,5);
 const pending=set=>{const d=[...set].sort();if(!d.length)return null;return d.length<=3?{main:d.map(short).join(', '),sub:''}:{main:`${d.length} días`,sub:`${short(d[0])} al ${short(d[d.length-1])}`};};
 const cell=set=>{const p=pending(set);return p?`<td style="padding:8px 10px;white-space:nowrap;vertical-align:top"><strong style="color:#b91c1c">${p.main}</strong>${p.sub?`<br><span style="font-size:11px;color:#64748b">${p.sub}</span>`:''}</td>`:'<td style="padding:8px 10px;color:#94a3b8;vertical-align:top">—</td>';};
 const plain=set=>{const p=pending(set);return p?p.main+(p.sub?` (${p.sub})`:''):'—';};
 const subject=`Obraxis · Pendientes y alertas de equipos · ${summary.company} · ${date(summary.day)}`;
 // Reuse the existing company header, logo attachment, card and footer.
 const base=renderEnexPendingEmail({company:summary.company,name:summary.name,count:items.length+alerts.length,vehicles:[],oldest:items.map(i=>i.fecha).sort()[0]||summary.day,day:summary.day},branding);
 const scope=summary.scope==='company'?'Todas las obras de tu empresa.':'Solo tus obras asignadas.';
 const th='padding:6px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#64748b;text-align:left;font-weight:bold';
 const detail=sections.map(w=>`<div style="margin-top:18px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden"><div style="background:#1e3a8a;color:#ffffff;padding:9px 12px;font-size:13px;font-weight:bold">${esc(w.obra)}</div><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f8fafc"><th style="${th}">Equipo</th><th style="${th};width:27%">Reporte</th><th style="${th};width:27%">Checklist</th></tr></thead><tbody>${w.rows.map(r=>`<tr style="border-top:1px solid #e2e8f0"><td style="padding:8px 10px;vertical-align:top"><strong style="color:#0f172a">${esc(r.codigo)}</strong><br><span style="font-size:11px;color:#64748b">${esc(r.equipo)}</span></td>${cell(r.Reporte)}${cell(r.Checklist)}</tr>`).join('')}</tbody></table></div>`).join('');
 const button=`<p style="text-align:center;margin:24px 0 16px"><a href="https://www.obraxis.cl/dashboard?modulo=maquinaria" style="display:inline-block;padding:12px 20px;background:#1e3a8a;color:white;border-radius:8px;font-size:13px;font-weight:bold;text-decoration:none">Revisar en Obraxis</a></p>`;
 const pendingBlock=items.length?`<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px 14px;font-size:14px"><strong>${counts}</strong><br><span style="font-size:12px;color:#475569">${totals} · ${scope}</span></div>${detail}`:'';
 // Respuestas marcadas del último checklist de cada equipo: máquina, pregunta y respuesta.
 const flagged=new Map();
 for(const alert of alerts){
  const work=flagged.get(alert.obra)||{obra:alert.obra,units:new Map()};flagged.set(alert.obra,work);
  const key=JSON.stringify([alert.equipment||alert.form,alert.day||'']);
  const unit=work.units.get(key)||{codigo:alert.equipment||alert.form,equipo:alert.equipment?(alert.equipment_type||''):'',day:alert.day||'',informant:alert.informant||'',matches:[]};work.units.set(key,unit);
  for(const m of alert.matches||[])if(!unit.matches.some(x=>x.question===m.question&&x.answer===m.answer))unit.matches.push(m);
 }
 const flaggedWorks=[...flagged.values()].sort((a,b)=>String(a.obra).localeCompare(String(b.obra),'es')).map(w=>({obra:w.obra,units:[...w.units.values()].sort((a,b)=>String(a.codigo).localeCompare(String(b.codigo),'es',{numeric:true}))}));
 const flaggedCount=flaggedWorks.reduce((n,w)=>n+w.units.length,0);
 const when=u=>!u.day||u.day===String(summary.day).slice(0,10)?'Checklist de hoy':`Último checklist: ${short(u.day)}`;
 const flaggedTitle=`${plural(flaggedCount,'equipo','equipos')} con respuestas marcadas`;
 const alertSection=flaggedCount?`<div style="margin:0 0 20px"><div style="background:#fef2f2;border:1px solid #fecaca;border-left:4px solid #dc2626;border-radius:10px;padding:12px 14px;font-size:14px;color:#991b1b"><strong>&#9888; ${flaggedTitle}</strong><br><span style="font-size:12px;color:#7f1d1d">Respuestas del último checklist de cada equipo que requieren revisión.</span></div>${flaggedWorks.map(w=>`<div style="margin-top:12px;border:1px solid #fecaca;border-radius:10px;overflow:hidden"><div style="background:#b91c1c;color:#ffffff;padding:9px 12px;font-size:13px;font-weight:bold">${esc(w.obra)}</div><table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>${w.units.map((u,i)=>`<tr${i?' style="border-top:1px solid #fee2e2"':''}><td style="padding:8px 10px;vertical-align:top;width:34%"><strong style="color:#0f172a">${esc(u.codigo)}</strong>${u.equipo?`<br><span style="font-size:11px;color:#64748b">${esc(u.equipo)}</span>`:''}<br><span style="font-size:11px;color:#64748b">${when(u)}</span></td><td style="padding:8px 10px;vertical-align:top">${u.matches.map(m=>`<div style="margin-bottom:4px"><span style="color:#334155">${esc(m.question)}:</span> <strong style="color:#b91c1c">${esc(m.answer)}</strong></div>`).join('')}${u.informant?`<span style="font-size:11px;color:#94a3b8">Informó: ${esc(u.informant)}</span>`:''}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>`:'';
 const footer=`<p style="font-size:11px;color:#64748b;line-height:1.6">${items.length?'Días sin registro: reportes hasta ayer, checklists hasta hoy. Solo se revisan los equipos marcados como obligatorios en Maquinaria. Un reporte de cero horas también cumple. ':''}${flaggedCount?'Las respuestas marcadas se informan hasta que el equipo registre un checklist nuevo sin ellas.':''}</p>`;
 const inner=`<div style="border-bottom:2px solid #1e3a8a;padding-bottom:12px;margin-bottom:16px"><span style="font-size:11px;font-weight:bold;color:#1e3a8a;text-transform:uppercase">${esc(summary.company)} • Maquinaria</span><h2 style="color:#0f172a;margin:6px 0 2px;font-size:20px">Reportes y checklists pendientes</h2><p style="color:#64748b;font-size:12px;margin:0">${date(summary.day)} · Revisión diaria de las 11:00 · Hola, ${esc(summary.name)}</p></div>
 ${alertSection}${pendingBlock}${button}${footer}`;
 const start=base.html.indexOf('  <div style="border-bottom:'),end=base.html.indexOf('\n </div>\n <p style="max-width:650px',start);
 if(start<0||end<0)throw Error('La plantilla base del correo cambió; revisar antes de enviar.');
 const html=(base.html.slice(0,start)+inner+base.html.slice(end)).replace(/<title>.*?<\/title>/,`<title>${esc(subject)}</title>`);
 const text=[subject,`Hola, ${summary.name}.`,...(flaggedCount?[flaggedTitle,...flaggedWorks.map(w=>[w.obra,...w.units.map(u=>`- ${u.codigo}${u.equipo?' · '+u.equipo:''} (${when(u)}) | ${u.matches.map(m=>`${m.question}: ${m.answer}`).join(' | ')}`)].join('\n'))]:[]),...(items.length?[`${counts} · ${totals} · ${scope}`,...sections.map(w=>[w.obra,...w.rows.map(r=>`- ${r.codigo} · ${r.equipo} | Reporte: ${plain(r.Reporte)} | Checklist: ${plain(r.Checklist)}`)].join('\n')),'Reportes hasta ayer; checklists hasta hoy. Solo equipos marcados como obligatorios.']:[]),'https://www.obraxis.cl/dashboard?modulo=maquinaria'].join('\n\n');
 return {subject,html,text,...(base.attachments?{attachments:base.attachments}:{})};
}
