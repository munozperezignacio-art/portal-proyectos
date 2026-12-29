import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Minus,Plus,RotateCcw} from 'lucide-react';
import {clampPitch,depthTicks,pick3d,scene3d} from '../utils/pileViewer';

// Pile field in depth: every pile hangs from the ground down to its executed length, drawn as compacted gravel.
// Drag to turn it, the buttons (or the wheel, once clicked) to zoom. Drawn on a canvas so hundreds of
// piles stay smooth while turning; the 2D plan remains the keyboard and screen-reader route to one pile.
const HOME={yaw:-0.6,pitch:0.62,zoom:1,panX:0,panY:0};
const VIEWS=[['Isométrica',{yaw:-0.6,pitch:0.62}],['Planta',{yaw:0,pitch:Math.PI/2}],['Lateral',{yaw:0,pitch:0.06}]];
const ghost={fill:'rgba(148,163,184,0.10)',stroke:'rgba(100,116,139,0.55)'};
const missing={fill:'rgba(239,68,68,0.12)',stroke:'rgba(185,28,28,0.9)'};

// A gravel pile is built by compacting one lift of aggregate over another, so it is a stack of bulbs
// about as tall as the pile is wide, pinched where two lifts meet, with the stones showing.
// Same stones on every redraw: the sequence is seeded by the pile.
function stones(seed){let h=2166136261;for(const ch of String(seed))h=Math.imul(h^ch.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);h^=h>>>16;return (h>>>0)/4294967296;};}
function gravelPile(ctx,item,c){
 const {X,top,rx,ry,pile}=item,bottom=item.bottom,height=bottom-top;
 const lifts=Math.min(60,Math.max(1,Math.round(pile.longitud/((pile.diametro||0.7)*0.95)))),step=height/lifts,bulbs=step>=6&&rx>=3.5,rnd=stones(pile.id);
 // Neck at the seams, belly in the middle of each lift; every bulb a little different. The belly stays
 // close to the real width so neighbouring piles keep the gap they have on site. From far away a pile is
 // too thin for any of this and is drawn as a plain slim shaft.
 const neck=bulbs?rx*0.8:rx,belly=Array.from({length:lifts},()=>bulbs?rx*(1.3+rnd()*0.16):rx);
 ctx.beginPath();ctx.moveTo(X-neck,top);
 for(let i=0;i<lifts;i++)ctx.quadraticCurveTo(X-belly[i],top+step*(i+0.5),X-neck,top+step*(i+1));
 ctx.ellipse(X,bottom,neck,Math.max(ry*0.84,0.01),0,Math.PI,0,true);
 for(let i=lifts-1;i>=0;i--)ctx.quadraticCurveTo(X+belly[i],top+step*(i+0.5),X+neck,top+step*i);
 ctx.closePath();
 const shade=ctx.createLinearGradient(X-rx*1.2,0,X+rx*1.2,0);shade.addColorStop(0,c.stroke);shade.addColorStop(0.35,c.fill);shade.addColorStop(1,c.stroke);
 ctx.fillStyle=shade;ctx.fill();
 ctx.save();ctx.clip();
 const wide=rx*1.15;
 // Each bulb is darker towards its seams, which is what makes the stack read as separate lifts.
 if(bulbs)for(let i=0;i<lifts;i++){const y=top+step*i,round=ctx.createLinearGradient(0,y,0,y+step);round.addColorStop(0,'rgba(15,23,42,0.42)');round.addColorStop(0.28,'rgba(255,255,255,0.10)');round.addColorStop(0.6,'rgba(15,23,42,0)');round.addColorStop(1,'rgba(15,23,42,0.46)');ctx.fillStyle=round;ctx.fillRect(X-wide,y,wide*2,step+ry);}
 // The stones: light and dark flecks over the status colour.
 const size=Math.max(1,Math.min(3.4,rx*0.36)),count=rx<3?0:Math.min(260,Math.round(wide*2*height/(size*size*(bulbs?3.2:6))));
 for(let i=0;i<count;i++){const x=X+(rnd()*2-1)*wide,y=top+rnd()*(height+ry),w=size*(0.55+rnd()*0.9);ctx.fillStyle=rnd()<0.55?'rgba(255,255,255,0.42)':'rgba(15,23,42,0.34)';ctx.beginPath();ctx.ellipse(x,y,w/2,w*0.38,rnd()*Math.PI,0,Math.PI*2);ctx.fill();}
 ctx.restore();ctx.lineWidth=0.8;ctx.strokeStyle=c.stroke;ctx.stroke();
 return rnd;
}
// Top of an executed pile: the gravel seen from above.
function gravelTop(ctx,item,rnd){
 const {X,top,rx,ry}=item;if(rx<3||ry<1.5)return;
 ctx.save();ctx.beginPath();ctx.ellipse(X,top,rx,ry,0,0,Math.PI*2);ctx.clip();
 const size=Math.max(1,Math.min(3.2,rx*0.34)),count=Math.min(40,Math.round(rx*ry*3.14/(size*size*2.5)));
 for(let i=0;i<count;i++){const a=rnd()*Math.PI*2,d=Math.sqrt(rnd()),w=size*(0.6+rnd()*0.9);ctx.fillStyle=rnd()<0.5?'rgba(255,255,255,0.4)':'rgba(15,23,42,0.28)';ctx.beginPath();ctx.ellipse(X+Math.cos(a)*d*rx,top+Math.sin(a)*d*ry,w/2,Math.max(0.4,w*0.36*ry/rx),0,0,Math.PI*2);ctx.fill();}
 ctx.restore();
}
function cylinder(ctx,x,top,bottom,rx,ry,fill,stroke,dash){
 ctx.beginPath();ctx.moveTo(x-rx,top);ctx.lineTo(x-rx,bottom);ctx.ellipse(x,bottom,rx,Math.max(ry,0.01),0,Math.PI,0,true);ctx.lineTo(x+rx,top);ctx.closePath();
 ctx.fillStyle=fill;ctx.fill();ctx.setLineDash(dash||[]);ctx.strokeStyle=stroke;ctx.stroke();ctx.setLineDash([]);
}
function draw(canvas,scene,{colourOf,selectedId,width,height,vscale}){
 const ratio=window.devicePixelRatio||1,ctx=canvas.getContext('2d');
 if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);}
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
 if(!scene)return;
 const path=points=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.X,p.Y):ctx.moveTo(p.X,p.Y));ctx.closePath();};
 // Box of the field: floor at the deepest pile, then the ground the piles hang from.
 ctx.lineWidth=1;ctx.strokeStyle='#cbd5e1';
 if(scene.depth>0){ctx.setLineDash([4,4]);path(scene.floor);ctx.stroke();scene.ground.forEach((g,i)=>{ctx.beginPath();ctx.moveTo(g.X,g.Y);ctx.lineTo(scene.floor[i].X,scene.floor[i].Y);ctx.stroke();});ctx.setLineDash([]);}
 path(scene.ground);ctx.fillStyle='rgba(226,232,240,0.45)';ctx.fill();ctx.strokeStyle='#94a3b8';ctx.stroke();
 // Depth ruler on the leftmost corner.
 if(scene.depth>0){
  const corner=scene.ground.reduce((best,g,i)=>g.X<scene.ground[best].X?i:best,0),g=scene.ground[corner],f=scene.floor[corner];
  ctx.fillStyle='#475569';ctx.font='10px sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
  if(Math.abs(f.Y-g.Y)>30)for(const tick of depthTicks(scene.depth)){const y=g.Y+(f.Y-g.Y)*tick/scene.depth;ctx.beginPath();ctx.moveTo(g.X-4,y);ctx.lineTo(g.X,y);ctx.strokeStyle='#64748b';ctx.stroke();ctx.fillText(`−${tick} m`,g.X-7,y);}
 }
 ctx.lineWidth=0.8;
 for(const item of scene.items){
  const {pile:p,X,top,rx,ry}=item,c=colourOf(p);let grain=null;
  // Piles set aside by the viewer are drawn faint, so the ones behind them show through.
  ctx.globalAlpha=c.faded?0.3:1;
  if(!p.executed){
   if(item.design!=null)cylinder(ctx,X,top,item.design,rx,ry,ghost.fill,ghost.stroke,[3,3]);
  }else{
   const bottom=item.bottom??top;
   // The length still missing to reach the project length hangs below the executed pile.
   if(item.design!=null&&p.faltante>0)cylinder(ctx,X,bottom,item.design,rx,ry,missing.fill,missing.stroke,[3,2]);
   if(item.bottom!=null){if(c.faded)cylinder(ctx,X,top,bottom,rx,ry,c.fill,c.stroke);else grain=gravelPile(ctx,item,c);}
  }
  ctx.beginPath();ctx.ellipse(X,top,rx,Math.max(ry,0.01),0,0,Math.PI*2);ctx.fillStyle=c.fill;ctx.fill();
  if(grain)gravelTop(ctx,item,grain);
  ctx.beginPath();ctx.ellipse(X,top,rx,Math.max(ry,0.01),0,0,Math.PI*2);ctx.strokeStyle=c.stroke;ctx.stroke();
 }
 ctx.globalAlpha=1;
 const chosen=scene.items.find(i=>i.pile.id===selectedId);
 if(chosen){
  const end=Math.max(chosen.bottom??chosen.top,chosen.design??chosen.top);
  ctx.lineWidth=2;ctx.strokeStyle='#facc15';ctx.strokeRect(chosen.X-chosen.rx-3,chosen.top-chosen.ry-3,chosen.rx*2+6,end-chosen.top+chosen.ry*2+6);
  ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#ffffff';
  ctx.strokeText(`Pila ${chosen.pile.numero}`,chosen.X,chosen.top-chosen.ry-6);ctx.fillStyle='#0f172a';ctx.fillText(`Pila ${chosen.pile.numero}`,chosen.X,chosen.top-chosen.ry-6);
 }
 // North arrow, bottom-left.
 const n=scene.north,ox=28,oy=height-28,len=6+12*Math.min(1,n.flat);
 ctx.lineWidth=1.5;ctx.strokeStyle='#1e3a8a';ctx.fillStyle='#1e3a8a';ctx.beginPath();ctx.moveTo(ox-n.x*len,oy-n.y*len);ctx.lineTo(ox+n.x*len,oy+n.y*len);ctx.stroke();
 ctx.beginPath();ctx.arc(ox+n.x*len,oy+n.y*len,2.5,0,Math.PI*2);ctx.fill();
 ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('N',ox+n.x*(len+9),oy+n.y*(len+9));
 if(vscale>1){ctx.font='10px sans-serif';ctx.textAlign='left';ctx.fillStyle='#64748b';ctx.fillText(`Profundidad exagerada ×${vscale}`,48,height-12);}
}

export default function PilePlan3D({piles,colourOf,selectedId,onPick,label='Vista 3D de las pilas',height=440}){
 const frame=useRef(null),canvas=useRef(null),drag=useRef(null);
 const [view,setView]=useState(HOME),[vscale,setVscale]=useState(1),[width,setWidth]=useState(600);
 useEffect(()=>{const el=frame.current;if(!el)return;const observer=new ResizeObserver(([entry])=>setWidth(Math.max(240,Math.round(entry.contentRect.width))));observer.observe(el);return()=>observer.disconnect();},[]);
 const scene=useMemo(()=>scene3d(piles,{...view,width,height,vscale}),[piles,view,width,height,vscale]);
 useEffect(()=>{if(canvas.current)draw(canvas.current,scene,{colourOf,selectedId,width,height,vscale});},[scene,colourOf,selectedId,width,height,vscale]);
 const zoomBy=useCallback(factor=>setView(v=>({...v,zoom:Math.min(12,Math.max(0.5,v.zoom*factor))})),[]);
 // The wheel zooms only after a click on the drawing, so scrolling the page over it keeps working.
 useEffect(()=>{const el=canvas.current;if(!el)return;const wheel=e=>{if(document.activeElement!==el)return;e.preventDefault();zoomBy(e.deltaY<0?1.15:1/1.15);};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel);},[zoomBy]);
 const at=e=>{const box=canvas.current.getBoundingClientRect();return [e.clientX-box.left,e.clientY-box.top];};
 const down=e=>{canvas.current.setPointerCapture?.(e.pointerId);canvas.current.focus({preventScroll:true});drag.current={x:e.clientX,y:e.clientY,moved:false,pan:e.shiftKey||e.button===2,touch:e.pointerType==='touch'};};
 const move=e=>{const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.moved&&Math.hypot(dx,dy)<4)return;d.moved=true;d.x=e.clientX;d.y=e.clientY;
  // On touch the vertical gesture scrolls the page; the camera height is set with the view buttons.
  setView(v=>d.pan?{...v,panX:v.panX+dx,panY:v.panY+dy}:{...v,yaw:v.yaw+dx*0.01,pitch:d.touch?v.pitch:clampPitch(v.pitch+dy*0.01)});};
 const up=e=>{const d=drag.current;drag.current=null;if(d&&!d.moved){const [x,y]=at(e);onPick?.(pick3d(scene,x,y));}};
 const key=e=>{const step=0.12,moves={ArrowLeft:{yaw:-step},ArrowRight:{yaw:step},ArrowUp:{pitch:step},ArrowDown:{pitch:-step}}[e.key];
  if(moves){e.preventDefault();setView(v=>({...v,yaw:v.yaw+(moves.yaw||0),pitch:clampPitch(v.pitch+(moves.pitch||0))}));}
  else if(e.key==='+'||e.key==='='){e.preventDefault();zoomBy(1.25);}else if(e.key==='-'){e.preventDefault();zoomBy(0.8);}};
 const chip=active=>`rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer ${active?'border-blue-900 bg-blue-900 text-white':'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}`;
 const same=(a,b)=>Math.abs(a-b)<0.01;
 if(!scene)return <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">Las pilas de esta partida no tienen coordenadas para dibujar la vista 3D.</p>;
 return <div className="space-y-2">
  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
   <div role="group" aria-label="Vista de la cámara" className="flex flex-wrap gap-1.5">{VIEWS.map(([name,angles])=><button type="button" key={name} aria-pressed={same(view.yaw,angles.yaw)&&same(view.pitch,angles.pitch)} className={chip(same(view.yaw,angles.yaw)&&same(view.pitch,angles.pitch))} onClick={()=>setView(v=>({...v,...angles}))}>{name}</button>)}</div>
   <div role="group" aria-label="Escala de la profundidad" className="flex flex-wrap items-center gap-1.5"><span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Profundidad</span>{[1,2,3].map(n=><button type="button" key={n} aria-pressed={vscale===n} aria-label={`Profundidad ×${n}`} className={chip(vscale===n)} onClick={()=>setVscale(n)}>×{n}</button>)}</div>
  </div>
  <div ref={frame} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
   <canvas ref={canvas} role="img" tabIndex={0} aria-label={`${label}. Arrastra para girar; flechas para girar y + o − para acercar.`} style={{width:'100%',height,touchAction:'pan-y',cursor:'grab',display:'block'}} className="outline-none focus-visible:ring-2 focus-visible:ring-blue-900"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{drag.current=null;}} onKeyDown={key} onContextMenu={e=>e.preventDefault()}/>
   <div className="absolute right-2 top-2 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm">
    <button type="button" aria-label="Alejar la vista 3D" onClick={()=>zoomBy(0.8)} className="rounded-lg p-1.5 text-blue-900 hover:bg-slate-100 cursor-pointer"><Minus className="h-4 w-4"/></button>
    <button type="button" aria-label="Acercar la vista 3D" onClick={()=>zoomBy(1.25)} className="rounded-lg p-1.5 text-blue-900 hover:bg-slate-100 cursor-pointer"><Plus className="h-4 w-4"/></button>
    <button type="button" aria-label="Restablecer la vista 3D" title="Restablecer la vista" onClick={()=>{setView(HOME);setVscale(1);}} className="rounded-lg p-1.5 text-blue-900 hover:bg-slate-100 cursor-pointer"><RotateCcw className="h-4 w-4"/></button>
   </div>
  </div>
  <p className="text-xs text-slate-500">Arrastra para girar. Con Mayús y arrastrar se desplaza; acerca con + y −. Toca una pila para ver su detalle.</p>
 </div>;
}
