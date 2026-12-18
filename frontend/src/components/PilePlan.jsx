import React from 'react';
import {pileDiagram} from '../../../mobile/src/lib/specialtyJournal.mjs';

// Pile layout by coordinates. Picking on the drawing replaces searching a list:
// yellow = chosen now, outlined = available, grey = already registered elsewhere.
export default function PilePlan({elements,pickedIds=[],isTaken=e=>!!e.sesion_id,onPick,label='Plano de pilas',legend=['Elegidas','Disponibles','Ya registradas']}){
 const points=pileDiagram(elements,pickedIds);
 if(!points.length)return <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Las pilas de esta partida no tienen coordenadas para dibujar el plano. Agrégalas por número.</p>;
 const r=points.length<=40?11:points.length<=120?7:points.length<=400?4.5:3;
 const picked=new Set(pickedIds);
 return <div className="space-y-2">
  <svg viewBox="0 0 600 400" role="group" aria-label={label} className="max-h-[420px] w-full rounded-xl border border-slate-200 bg-slate-50">
   {points.map(p=>{const chosen=picked.has(p.id),taken=!chosen&&isTaken(p),name=`Pila ${p.numero} · ${p.frente||'Sin frente'}`;
    return <g key={p.id} role="button" tabIndex={taken?-1:0} aria-disabled={taken||undefined} aria-pressed={chosen} aria-label={`${name}${taken?' · ya registrada':chosen?' · elegida':''}`} className={taken?'outline-none':'cursor-pointer outline-none focus-visible:opacity-70'} onClick={()=>{if(!taken)onPick?.(p);}} onKeyDown={e=>{if(!taken&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onPick?.(p);}}}>
     <title>{name}</title>
     <circle cx={p.x} cy={p.y} r={chosen?r+1:r} fill={chosen?'#facc15':taken?'#cbd5e1':'#ffffff'} stroke={chosen?'#92400e':taken?'#cbd5e1':'#1e3a8a'} strokeWidth="1.2"/>
     {r>=11&&<text x={p.x} y={p.y+3} textAnchor="middle" fontSize="8" fontWeight="700" fill={chosen?'#713f12':taken?'#64748b':'#1e3a8a'} pointerEvents="none">{p.numero}</text>}
    </g>;})}
  </svg>
  <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-600"><span><span className="text-yellow-400">●</span> {legend[0]}</span><span><span className="text-blue-900">○</span> {legend[1]}</span><span><span className="text-slate-300">●</span> {legend[2]}</span></p>
 </div>;
}
