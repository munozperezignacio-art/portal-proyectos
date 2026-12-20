import React from 'react';
import {pileDiagram} from '../../../mobile/src/lib/specialtyJournal.mjs';

// Pile layout by coordinates. Picking on the drawing replaces searching a list.
// Default colours: yellow = chosen now, outlined = available, grey = already registered elsewhere.
// With `tone`, every pile is painted by its own state instead (see `tones`) and `legend` is [[tone,label],…].
const tones={
 picked:{fill:'#facc15',stroke:'#92400e',text:'#713f12'},
 ok:{fill:'#10b981',stroke:'#047857',text:'#ffffff'},
 warn:{fill:'#fbbf24',stroke:'#b45309',text:'#713f12'},
 idle:{fill:'#ffffff',stroke:'#1e3a8a',text:'#1e3a8a'},
 mute:{fill:'#e2e8f0',stroke:'#cbd5e1',text:'#64748b'},
};
export default function PilePlan({elements,pickedIds=[],isTaken=e=>!!e.sesion_id,onPick,tone,label='Plano de pilas',legend=['Elegidas','Disponibles','Ya registradas'],className='max-h-[420px]'}){
 const points=pileDiagram(elements,pickedIds);
 if(!points.length)return <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Las pilas de esta partida no tienen coordenadas para dibujar el plano. Agrégalas por número.</p>;
 const r=points.length<=40?11:points.length<=120?7:points.length<=400?4.5:3;
 const picked=new Set(pickedIds);
 const entries=tone?legend:[['picked',legend[0]],['idle',legend[1]],['mute',legend[2]]];
 return <div className="space-y-2">
  <svg viewBox="0 0 600 400" role="group" aria-label={label} className={`${className} w-full rounded-xl border border-slate-200 bg-slate-50`}>
   {points.map(p=>{const chosen=picked.has(p.id),taken=!tone&&!chosen&&isTaken(p),kind=chosen?'picked':tone?tone(p):taken?'mute':'idle',c=tones[kind]||tones.idle,name=`Pila ${p.numero} · ${p.frente||'Sin frente'}`;
    return <g key={p.id} role="button" tabIndex={taken?-1:0} aria-disabled={taken||undefined} aria-pressed={chosen} aria-label={`${name}${taken?' · ya registrada':chosen?' · elegida':''}`} className={taken?'outline-none':'cursor-pointer outline-none focus-visible:opacity-70'} onClick={()=>{if(!taken)onPick?.(p);}} onKeyDown={e=>{if(!taken&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onPick?.(p);}}}>
     <title>{name}</title>
     <circle cx={p.x} cy={p.y} r={chosen?r+1:r} fill={c.fill} stroke={c.stroke} strokeWidth="1.2"/>
     {r>=11&&<text x={p.x} y={p.y+3} textAnchor="middle" fontSize="8" fontWeight="700" fill={c.text} pointerEvents="none">{p.numero}</text>}
    </g>;})}
  </svg>
  <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-600">{entries.map(([kind,text])=><span key={kind} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border" style={{background:tones[kind].fill,borderColor:tones[kind].stroke}}/>{text}</span>)}</p>
 </div>;
}
