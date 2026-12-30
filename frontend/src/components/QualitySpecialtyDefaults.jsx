import React,{useEffect,useState} from 'react';
import {Layers} from 'lucide-react';
import {ui,Notice} from './QualityUi';
import {criteriaIssue,gravelCriteria} from '../utils/pileViewer';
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
const SPECIALTIES=[GravelPiles];

export default function QualitySpecialtyDefaults({empresa}){
 return <section aria-label="Configuración de especialidades" className="space-y-4">
  <div><h3 className="text-base font-black text-slate-900">Criterios generales por especialidad</h3><p className="text-xs text-slate-500">Criterios generales de cada especialidad. Valen para todas las obras de {empresa||'la empresa'}; los datos propios de una obra, como el diámetro o el largo de proyecto, se cargan en Configuración por obra.</p></div>
  {SPECIALTIES.map((Card,i)=><Card key={i} empresa={empresa}/>)}
 </section>;
}
