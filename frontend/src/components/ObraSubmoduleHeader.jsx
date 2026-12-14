import React, { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

// Encabezado de submódulo de obra. Los botones y pestañas que cada submódulo
// envía a #obra-module-actions van en la misma tarjeta cuando caben junto al
// título; si no caben, pasan a una barra propia debajo, del ancho de los botones.
const GAP = 16;

export default function ObraSubmoduleHeader({ title, subtitle, Icon, onBack }) {
  const wrapRef = useRef(null);
  const titleRef = useRef(null);
  const actionsRef = useRef(null);
  const [split, setSplit] = useState(false);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const actions = actionsRef.current;
    if (!wrap || !actions || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const items = actions.children.length;
      const prev = [actions.style.width, actions.style.maxWidth, actions.style.position];
      actions.style.position = 'absolute'; actions.style.maxWidth = 'none'; actions.style.width = 'max-content';
      const actionsWidth = actions.getBoundingClientRect().width;
      [actions.style.width, actions.style.maxWidth, actions.style.position] = prev;
      const titleWidth = titleRef.current ? titleRef.current.scrollWidth : 0;
      const padding = 40 + 16; // p-5 a cada lado de la tarjeta y p-2 de la barra
      setSplit(items > 0 && titleWidth + GAP + actionsWidth + padding > wrap.clientWidth);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(wrap);
    const mutations = new MutationObserver(measure);
    mutations.observe(actions, { childList: true, subtree: true, characterData: true });
    return () => { resize.disconnect(); mutations.disconnect(); };
  }, []);

  const card = 'rounded-3xl border border-slate-200 bg-white shadow-xs';
  return <div ref={wrapRef} data-layout={split ? 'split' : 'inline'} className={`mb-2 ${split ? 'flex flex-col gap-2' : `${card} flex items-center gap-4 p-5`}`}>
    <header className={`flex min-w-0 items-center gap-4 ${split ? `${card} p-5` : 'shrink-0'}`}>
      <div ref={titleRef} className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Volver a Módulos de Operación" className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-primary hover:bg-slate-100"><ArrowLeft className="h-4 w-4" /> Módulos</button>
        {Icon && <span className="shrink-0 rounded-xl bg-slate-50 p-2.5 text-primary"><Icon className="h-6 w-6" aria-hidden="true" /></span>}
        <div className="min-w-0">
          <h2 className="text-lg font-black leading-tight tracking-tight text-slate-900 sm:text-xl">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
    </header>
    <div id="obra-module-actions" ref={actionsRef} className={`flex max-w-full flex-wrap items-center gap-2 [&_div]:max-w-full [&_div.flex]:flex-wrap ${split ? `${card} w-fit self-end p-2 [&_button]:whitespace-normal` : 'ml-auto justify-end [&_button]:whitespace-nowrap'}`} />
  </div>;
}
