import React,{useEffect,useState} from 'react';
import {Layers} from 'lucide-react';
import {ui,Notice} from './QualityUi';
import {CRITERIA_KEYS,criteriaIssue,gravelCriteria,workCriteria} from '../utils/pileViewer';
import {loadSpecialtyDefaults,saveSpecialtyDefaults} from '../utils/specialtyDefaults';

// Calidad → Configuración de especialidades: what a specialty accepts, set once for the whole company.
// Each specialty is a card; today there is one, and new specialties add theirs to SPECIALTIES.
const fmt=(n,digits=2)=>Number(n).toLocaleString('es-CL',{maximumFractionDigits:digits});
const blank={factor_compactacion:'',tolerancia_inferior:'',tolerancia_superior:''};

function GravelPiles({empresa}){
 const [draft,setDraft]=useState(blank),[state,setState]=useState('loading'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;setState('loading');loadSpecialtyDefaults(empresa,'pilas_grava').then(({datos,ready})=>{if(!active)return;setDraft({...blank,...Object.fromEntries(Object.keys(blank).map(k=>[k,datos[k]==null?'':String(datos[k]).replace('.',',')]))});setState(ready?'ready':'missing');}).catch(e=>{if(active){setNotice(e.message);setState('ready');}});return()=>{active=false;};},[empresa]);
 const issue=criteriaIssue(draft),rule=gravelCriteria(draft);
 const save=async e=>{e.preventDefault();if(issue){setNotice(issue);return;}setBusy(true);setNotice('');
  try{const number=k=>String(draft[k]).trim()===''?null:Number(String(draft[k]).replace(',','.'));await saveSpecialtyDefaults(empresa,'pilas_grava',Object.fromEntries(Object.keys(blank).map(k=>[k,number(k)]).filter(([,v])=>v!=null)));setNotice('Configuración guardada. Rige para todas las obras de la empresa.');}
  catch(error){setNotice(error.message);}finally{setBusy(false);}};
 const input=(key,label,hint,placeholder)=><label className={ui.label}>{label}<input aria-label={label} inputMode="decimal" className={ui.field} placeholder={placeholder} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/><span className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-slate-500">{hint}</span></label>;
 return <form onSubmit={save} aria-label="Configuración general de Pilas de grava" className={`${ui.card} space-y-4 p-5`}>
  <div className="flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-2.5 text-blue-900"><Layers className="h-4 w-4"/></span><div><h4 className="font-black text-slate-900">Pilas de grava</h4><p className="text-xs text-slate-500">Cuánta grava se espera en una pila y qué desviación se acepta como conforme.</p></div></div>
  {state==='missing'&&<Notice>Esta configuración todavía no está habilitada en la base de datos, así que no se puede guardar. Mientras tanto el visor compara contra el volumen geométrico, sin factor ni tolerancia.</Notice>}
  {notice&&<Notice>{notice}</Notice>}
  {state==='loading'?<p role="status" className="text-sm text-slate-500">Cargando configuración…</p>:<>
   <div className="grid gap-4 md:grid-cols-3">
    {input('factor_compactacion','Factor de compactación','Volumen esperado = volumen geométrico × factor.','1,3')}
    {input('tolerancia_inferior','Tolerancia hacia abajo (%)','Hasta cuánto menos que lo esperado se acepta.','10')}
    {input('tolerancia_superior','Tolerancia hacia arriba (%)','Hasta cuánto más que lo esperado se acepta.','10')}
   </div>
   {!issue&&<p role="status" aria-label="Ejemplo del rango" className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">Ejemplo: una pila con volumen geométrico de 10 m³ debería ocupar <strong>{fmt(10*rule.factor)} m³</strong> de grava y es conforme entre <strong>{fmt(10*rule.factor*(1-rule.inferior/100))}</strong> y <strong>{fmt(10*rule.factor*(1+rule.superior/100))} m³</strong>. Bajo ese rango se marca con menos grava, y sobre él con más grava.</p>}
   <div className="flex justify-end"><button type="submit" className={ui.primary} disabled={busy||state==='missing'}>Guardar configuración</button></div>
  </>}
 </form>;
}
// Per-work criteria (Calidad global → Especialidades → Configurar → Criterios de aceptación). They live with the
// work's fixed data of the part; a blank value means "use the company's".
const own=fixed=>CRITERIA_KEYS.filter(k=>String(fixed?.[k]??'').trim()!=='');
export const criteriaHint=fixed=>own(fixed).length?'Propios de esta obra':'Los generales de la empresa';
export function WorkCriteria({empresa,cfg,call,refresh,disabled}){
 const saved=cfg.datos_fijos||{};
 const [draft,setDraft]=useState(()=>Object.fromEntries(CRITERIA_KEYS.map(k=>[k,String(saved[k]??'').replace('.',',')]))),[company,setCompany]=useState({}),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;loadSpecialtyDefaults(empresa,'pilas_grava').then(({datos})=>{if(active)setCompany(datos);}).catch(()=>{});return()=>{active=false;};},[empresa]);
 const issue=criteriaIssue(draft),rule=gravelCriteria(workCriteria(company,draft)),general=gravelCriteria(company);
 const store=async next=>{setBusy(true);setNotice('');
  try{const rest=Object.fromEntries(Object.entries(saved).filter(([k])=>!CRITERIA_KEYS.includes(k)));
   const values=Object.fromEntries(CRITERIA_KEYS.filter(k=>String(next[k]).trim()!=='').map(k=>[k,Number(String(next[k]).trim().replace(',','.'))]));
   await call('protocol_defaults',{partida_id:cfg.partida_id,datos_fijos:{...rest,...values},request_id:crypto.randomUUID()});await refresh();setDraft(next);
   setNotice(Object.keys(values).length?'Criterios guardados para esta obra.':'Esta obra vuelve a usar los criterios generales de la empresa.');}
  catch(error){setNotice(error.message);}finally{setBusy(false);}};
 const save=e=>{e.preventDefault();if(issue){setNotice(issue);return;}store(draft);};
 const input=(key,label,general)=><label className={ui.label}>{label}<input aria-label={label} inputMode="decimal" className={ui.field} placeholder={`General: ${fmt(general)}`} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/><span className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-slate-500">{String(draft[key]).trim()===''?`Vacío: usa el general de la empresa (${fmt(general)}).`:'Valor propio de esta obra.'}</span></label>;
 return <form onSubmit={save} aria-label="Criterios de aceptación de esta obra" className={`${ui.card} space-y-4 p-5`}>
  <div><h4 className={ui.title}>Criterios de aceptación</h4><p className="mt-1 text-xs text-slate-500">Cuánta grava se espera en una pila de esta obra y qué desviación se acepta. Deja un valor vacío para usar el general de la empresa.</p></div>
  {notice&&<Notice>{notice}</Notice>}
  <fieldset disabled={disabled||busy} className="grid gap-4 md:grid-cols-3">
   {input('factor_compactacion','Factor de compactación',general.factor)}
   {input('tolerancia_inferior','Tolerancia hacia abajo (%)',general.inferior)}
   {input('tolerancia_superior','Tolerancia hacia arriba (%)',general.superior)}
  </fieldset>
  {!issue&&<p role="status" aria-label="Ejemplo del rango" className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">En esta obra, una pila con volumen geométrico de 10 m³ debería ocupar <strong>{fmt(10*rule.factor)} m³</strong> de grava y es conforme entre <strong>{fmt(10*rule.factor*(1-rule.inferior/100))}</strong> y <strong>{fmt(10*rule.factor*(1+rule.superior/100))} m³</strong>.</p>}
  <div className="flex flex-wrap justify-end gap-2">{own(saved).length>0&&<button type="button" className={ui.button} disabled={disabled||busy} onClick={()=>store(Object.fromEntries(CRITERIA_KEYS.map(k=>[k,''])))}>Usar los generales de la empresa</button>}<button type="submit" className={ui.primary} disabled={disabled||busy}>Guardar criterios de la obra</button></div>
 </form>;
}
const SPECIALTIES=[GravelPiles];

export default function QualitySpecialtyDefaults({empresa}){
 return <section aria-label="Configuración de especialidades" className="space-y-4">
  <div><h3 className="text-base font-black text-slate-900">Criterios generales de la empresa</h3><p className="text-xs text-slate-500">Valen para todas las obras de {empresa||'la empresa'}. Una obra puede tener los suyos: elige la obra arriba y entra a Configurar en la especialidad.</p></div>
  {SPECIALTIES.map((Card,i)=><Card key={i} empresa={empresa}/>)}
 </section>;
}
