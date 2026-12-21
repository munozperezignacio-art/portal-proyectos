import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { COMPLIANCE_LABELS } from '../utils/myCompliance';
import { loadMyCompliance } from '../utils/myComplianceData';

const STATUS_STYLES = {
  atrasado: 'bg-rose-100 text-rose-700',
  pendiente: 'bg-amber-100 text-amber-800',
  opcional: 'bg-sky-100 text-sky-700',
  pausado: 'bg-slate-100 text-slate-600',
  completado: 'bg-emerald-100 text-emerald-700',
};
const CARD_STYLES = {
  atrasado: 'border-rose-200 bg-rose-50/60',
  pendiente: 'border-amber-200 bg-amber-50/60',
};

const complianceFormUrl = item => `${window.location.origin}${window.location.pathname}?prevencion_form=${encodeURIComponent(item.form.publico_token)}&asignacion=${item.id}`;

/**
 * Formularios preventivos que la persona debe completar en el periodo actual.
 * Se muestra en Inicio a todo usuario con asignaciones, tenga o no el módulo de Prevención.
 */
export default function MyCompliance({ user }) {
  const [loaded, setLoaded] = useState(null);
  const userId = user?.id, company = user?.empresa, owner = `${company}:${userId}`;
  const summary = loaded?.owner === owner ? loaded.summary : null;

  useEffect(() => {
    let live = true;
    if (!userId || !company) return undefined;
    loadMyCompliance(supabase, { id: userId, empresa: company })
      .then(result => { if (live) setLoaded({ owner: `${company}:${userId}`, summary: result }); })
      .catch(() => { /* Inicio no se bloquea si esta lista falla; se reintenta al volver. */ });
    return () => { live = false; };
  }, [userId, company]);

  if (!summary?.items.length) return null;
  return (
    <section aria-label="Mis cumplimientos de prevención" className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          <ShieldCheck className="h-4 w-4 text-primary" />Mis cumplimientos de prevención
        </h3>
        <span className="text-xs font-bold text-slate-500">{summary.todo ? `${summary.todo} por hacer` : 'Al día'}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {summary.items.map(item => (
          <div key={item.id} className={`flex flex-col rounded-2xl border p-3.5 ${CARD_STYLES[item.status] || 'border-slate-200 bg-white'}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 break-words text-sm font-bold leading-snug text-slate-800">{item.title}</p>
              <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black uppercase ${STATUS_STYLES[item.status]}`}>{COMPLIANCE_LABELS[item.status]}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{item.frecuencia} · {item.due}</p>
            {item.form?.publico_token ? (
              <button type="button" onClick={() => window.location.assign(complianceFormUrl(item))} className={`mt-3 min-h-10 w-full rounded-xl px-3 py-2 text-xs font-black transition ${item.status === 'completado' || item.status === 'pausado' ? 'border border-slate-300 bg-white text-slate-700 hover:border-primary hover:text-primary' : 'bg-primary text-white hover:bg-primary-hover'}`}>
                {item.status === 'completado' ? 'Realizar nuevamente' : item.status === 'pausado' ? 'Realizar de todos modos' : 'Realizar ahora'}
              </button>
            ) : <p className="mt-3 text-xs font-bold text-rose-600">El formulario todavía no está publicado. Avisa a Prevención.</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
