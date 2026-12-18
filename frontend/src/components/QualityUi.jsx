import React,{useEffect} from 'react';
import {X,ChevronLeft} from 'lucide-react';

// Shared look for Calidad → Protocolos por especialidad. Mirrors the platform's cards, tables and tabs.
export const ui={
 card:'rounded-2xl border border-slate-200 bg-white',
 label:'block text-[10px] font-extrabold uppercase tracking-wider text-slate-500',
 title:'text-sm font-black uppercase tracking-wide text-slate-900',
 field:'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900',
 button:'inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed',
 primary:'inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-900 bg-blue-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed',
 icon:'inline-flex items-center justify-center rounded-lg p-1.5 text-blue-900 transition hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed',
 link:'text-xs font-bold text-blue-900 hover:underline cursor-pointer disabled:opacity-40',
 th:'bg-slate-100 px-3.5 py-3 text-left text-[10px] font-extrabold uppercase tracking-wider text-slate-700',
 td:'border-t border-slate-200 px-3.5 py-3 text-sm text-slate-700 align-middle',
};
const tones={
 ok:'border-emerald-200 bg-emerald-50 text-emerald-700',
 warn:'border-amber-200 bg-amber-50 text-amber-700',
 info:'border-blue-200 bg-blue-50 text-blue-700',
 mute:'border-slate-200 bg-slate-50 text-slate-500',
 solid:'border-blue-900 bg-blue-900 text-white',
};
export const formatDay=d=>String(d||'').split('-').reverse().join('-');

export function Chip({tone='mute',children,className='',...rest}){
 return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${tones[tone]} ${className}`} {...rest}>{children}</span>;
}

// Filter chips: one choice among a few, with its count.
export function FilterChips({label,items,value,onChange}){
 return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{items.map(([id,text,count])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>onChange(id)} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer ${value===id?tones.solid:`${tones.mute} hover:bg-slate-100`}`}>{text}{count!=null&&<span>{count}</span>}</button>)}</div>;
}

// Underlined tabs, as in the PTS library. items: [id,label,badge?,badgeTone?]
export function UnderlineTabs({label,items,value,onChange}){
 return <nav aria-label={label} className="-mb-px flex gap-1 overflow-x-auto">
  {items.map(([id,text,badge,tone])=><button type="button" key={id} aria-label={text} aria-current={value===id?'page':undefined} onClick={()=>onChange(id)} className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-bold transition cursor-pointer ${value===id?'border-primary text-primary':'border-transparent text-slate-500 hover:text-slate-800'}`}>{text}{badge!=null&&badge!==''&&<span aria-hidden="true" className={`rounded-full px-1.5 py-px text-[10px] font-extrabold ${tone==='warn'?'bg-amber-100 text-amber-700':'bg-slate-200 text-slate-700'}`}>{badge}</span>}</button>)}
 </nav>;
}

export function Notice({tone='warn',children,role='status'}){
 return <p role={role} className={`rounded-xl border px-3.5 py-2.5 text-sm ${tones[tone]}`}>{children}</p>;
}

// Side panel for a focused task. Closes with Escape or its button; the caller confirms unsaved changes.
export function SidePanel({title,subtitle,onClose,busy,children,footer,wide=false}){
 useEffect(()=>{const key=e=>{if(e.key==='Escape'&&!busy)onClose();};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[onClose,busy]);
 return <div className="fixed inset-0 z-[90] flex justify-end">
  <div aria-hidden="true" className="absolute inset-0 bg-slate-950/50" onClick={()=>{if(!busy)onClose();}}/>
  <section role="dialog" aria-modal="true" aria-label={title} className={`relative flex h-full w-full flex-col bg-white shadow-2xl ${wide?'max-w-3xl':'max-w-xl'}`}>
   <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4"><div className="min-w-0"><h3 className="text-lg font-black text-slate-900">{title}</h3>{subtitle&&<p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}</div><button type="button" aria-label="Cerrar panel" disabled={busy} onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="h-4 w-4"/></button></header>
   <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
   {footer&&<footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-4">{footer}</footer>}
  </section>
 </div>;
}

// Header of one specialty: back to the list, what it is, and its main actions.
export function SpecialtyHeader({title,subtitle,onBack,actions,children}){
 return <div className={`${ui.card} px-5 pt-5`}>
  <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
   <div className="flex min-w-0 items-center gap-3">{onBack&&<button type="button" aria-label="Volver a las especialidades de la obra" onClick={onBack} className={`${ui.button} !px-2`}><ChevronLeft className="h-4 w-4"/></button>}<div className="min-w-0"><h3 className="text-base font-black text-slate-900">{title}</h3>{subtitle&&<div className="mt-0.5 text-xs text-slate-500">{subtitle}</div>}</div></div>
   {actions&&<div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
  {children&&<div className="border-t border-slate-100">{children}</div>}
 </div>;
}
