import React,{useMemo,useState} from 'react';
import {Minus,Plus} from 'lucide-react';
import {pileDiagram} from '../../../mobile/src/lib/specialtyJournal.mjs';

// Pile layout by coordinates. Picking on the drawing replaces searching a list.
// Default colours: yellow = chosen now, outlined = available, grey = already registered elsewhere.
// With `tone`, every pile is painted by its own state instead (see `tones`) and `legend` is [[tone,label],…].
// `legend={[]}` leaves the key to the caller, and `frontFilter={false}` the choice of structure.
// `className` sizes the drawing and `toolbarClass` places its zoom buttons, for callers that fill the screen.
const tones={
 picked:{fill:'#facc15',stroke:'#92400e',text:'#713f12'},
 ok:{fill:'#10b981',stroke:'#047857',text:'#ffffff'},
 warn:{fill:'#fbbf24',stroke:'#b45309',text:'#713f12'},
 idle:{fill:'#ffffff',stroke:'#1e3a8a',text:'#1e3a8a'},
 mute:{fill:'#e2e8f0',stroke:'#cbd5e1',text:'#64748b'},
};
// Radius that never lets neighbours overlap: dense fields (hundreds of piles under 2 m apart) get small
// dots and are read by zooming in, where numbers appear.
function radius(points){
 const base=points.length<=40?11:points.length<=120?7:points.length<=400?4.5:3;
 let nearest=Infinity;
 for(let i=0;i<points.length&&nearest>2;i++)for(let j=i+1;j<points.length;j++){const d=Math.hypot(points[i].x-points[j].x,points[i].y-points[j].y);if(d>0&&d<nearest)nearest=d;}
 return Math.max(1.2,Math.min(base,nearest*0.42));
}
// A tone is a name from `tones` or its own {fill,stroke,text}, for plans that paint by a measured value.
const colour=kind=>typeof kind==='object'&&kind?kind:tones[kind]||tones.idle;
const frontOf=e=>e.frente||'Sin frente';
export default function PilePlan({elements,pickedIds=[],isTaken=e=>!!e.sesion_id,onPick,tone,label='Plano de pilas',legend=['Elegidas','Disponibles','Ya registradas'],className='max-h-[420px]',front,onFront,frontFilter=true,toolbarClass='right-2 top-2'}){
 const [zoom,setZoom]=useState(1),[ownFront,setOwnFront]=useState('');
 // Drawing one structure at a time rescales the plan to it, so its piles come out larger.
 const fronts=useMemo(()=>[...new Set(elements.map(frontOf))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})),[elements]);
 const current=fronts.includes(front??ownFront)?(front??ownFront):'';
 const setFront=value=>{setZoom(1);setOwnFront(value);onFront?.(value);};
 const points=useMemo(()=>pileDiagram(current?elements.filter(e=>frontOf(e)===current):elements,[]),[elements,current]);
 const r=useMemo(()=>radius(points),[points]);
 if(!points.length)return <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Las pilas de esta partida no tienen coordenadas para dibujar el plano. Agrégalas por número.</p>;
 const picked=new Set(pickedIds);
 const entries=tone?legend:[['picked',legend[0]],['idle',legend[1]],['mute',legend[2]]];
 const numbered=r*zoom>=8,dense=r<6;
 return <div className="space-y-2">
  {frontFilter&&fronts.length>1&&(fronts.length<=5?<div role="group" aria-label="Estructura del plano" className="flex flex-wrap gap-1.5">{[['','Todas'],...fronts.map(f=>[f,f])].map(([value,text])=><button type="button" key={value} aria-pressed={current===value} onClick={()=>setFront(value)} className={`rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer ${current===value?'border-blue-900 bg-blue-900 text-white':'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}`}>{text}<span className="ml-1 font-normal opacity-80">{value?elements.filter(e=>frontOf(e)===value).length:elements.length}</span></button>)}</div>
   :<label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Estructura del plano<select aria-label="Estructura del plano" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900" value={current} onChange={e=>setFront(e.target.value)}><option value="">Todas las estructuras ({elements.length})</option>{fronts.map(f=><option key={f} value={f}>{f} ({elements.filter(e=>frontOf(e)===f).length})</option>)}</select></label>)}
  <div className="relative">
   <div className={`${className} overflow-auto rounded-xl border border-slate-200 bg-slate-50`}>
    <svg viewBox="0 0 600 400" role="group" aria-label={label} className={zoom===1?`${className} w-full`:'max-w-none'} style={zoom===1?undefined:{width:`${zoom*100}%`}}>
     {points.map(p=>{const chosen=picked.has(p.id),taken=!tone&&!chosen&&isTaken(p),kind=chosen?'picked':tone?tone(p):taken?'mute':'idle',c=colour(kind),name=`Pila ${p.numero} · ${p.frente||'Sin frente'}`;
      return <g key={p.id} role="button" tabIndex={taken?-1:0} aria-disabled={taken||undefined} aria-pressed={chosen} aria-label={`${name}${taken?' · ya registrada':chosen?' · elegida':''}`} className={taken?'outline-none':'cursor-pointer outline-none focus-visible:opacity-70'} onClick={()=>{if(!taken)onPick?.(p);}} onKeyDown={e=>{if(!taken&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onPick?.(p);}}}>
       <title>{name}</title>
       <circle cx={p.x} cy={p.y} r={chosen?r*1.15:r} fill={c.fill} stroke={c.stroke} strokeWidth={Math.min(1.2,r*0.22)}/>
       {numbered&&<text x={p.x} y={p.y+r*0.28} textAnchor="middle" fontSize={r*(String(p.numero).length>3?0.6:0.75)} fontWeight="700" fill={c.text} pointerEvents="none">{p.numero}</text>}
      </g>;})}
    </svg>
   </div>
   {dense&&<div className={`absolute ${toolbarClass} flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm`}>
    <button type="button" aria-label="Alejar el plano" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-1))} className="rounded-lg p-1.5 text-blue-900 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"><Minus className="h-4 w-4"/></button>
    <span className="w-9 text-center text-[11px] font-extrabold tabular-nums text-slate-700">{zoom}×</span>
    <button type="button" aria-label="Acercar el plano" disabled={zoom>=8} onClick={()=>setZoom(z=>Math.min(8,z+1))} className="rounded-lg p-1.5 text-blue-900 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"><Plus className="h-4 w-4"/></button>
   </div>}
  </div>
  {(entries.length>0||(dense&&!numbered))&&<p className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-slate-600">{entries.map(([kind,text])=><span key={text} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full border" style={{background:colour(kind).fill,borderColor:colour(kind).stroke}}/>{text}</span>)}{dense&&!numbered&&<span className="font-normal text-slate-500">Acerca el plano con + para ver los números y tocar con precisión.</span>}</p>}
 </div>;
}
