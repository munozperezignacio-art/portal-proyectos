import {progressShareMessage,activityIssues} from './progressShare.mjs';
export {activityMinutes,activityText,activityIssues,durationText,totalMinutes,mergeDayActivities,activitiesByReport,sameActivities} from './progressShare.mjs';
export function validateActivities(rows){
 const issues=activityIssues(rows),bad=issues.findIndex(Boolean);
 if(bad>=0)throw Error('Actividad '+(bad+1)+': '+issues[bad]);
 return rows;
}
export function progressDate(r){return r.fecha||r.fecha_avance||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(r.created_at));}
export function progressEntries(parts,reports){
 const norm=s=>String(s||'').trim().toLocaleLowerCase();
 const entries=parts.filter(p=>!p.es_titulo&&!['TITULO','GRUPO'].includes(p.unidad)).map(part=>({part,history:reports.filter(r=>r.partida_id!=null?String(r.partida_id)===String(part.id):norm(r.partida)===norm(part.partida)&&parts.filter(p=>norm(p.partida)===norm(part.partida)).length===1)}));
 const matched=new Set(entries.flatMap(e=>e.history));
 for(const r of reports.filter(r=>!matched.has(r))){let e=entries.find(e=>e.legacy===norm(r.partida));if(!e){e={part:{partida:r.partida,unidad:r.unidad},history:[],legacy:norm(r.partida)};entries.push(e);}e.history.push(r);}
 return entries;
}
export function dailyProgressMessage(work,date,rows,reports,notes,parts=[],options){return progressShareMessage(work,date,rows,progressEntries(parts,reports),notes,options);}
