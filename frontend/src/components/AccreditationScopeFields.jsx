import React, { useMemo, useState } from 'react';
import { ACCREDITATION_SECTIONS, ALL_SECTIONS } from '../utils/accreditationSections';

// Qué se le pide al externo y quiénes de la empresa aprueban sus documentos.
export default function AccreditationScopeFields({ secciones, aprobadores, onChange, users, disabledApprovers = false }) {
  const [search, setSearch] = useState('');
  const selectedSections = secciones?.length ? secciones : ALL_SECTIONS;
  const selectedApprovers = Array.isArray(aprobadores) ? aprobadores : [];
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (users || []).filter(u => !term || `${u.nombre || ''} ${u.correo || ''} ${u.cargo || ''}`.toLowerCase().includes(term));
  }, [users, search]);

  const toggleSection = key => {
    const next = selectedSections.includes(key) ? selectedSections.filter(item => item !== key) : [...selectedSections, key];
    if (!next.length) return;
    onChange({ secciones: ALL_SECTIONS.filter(item => next.includes(item)), aprobadores: selectedApprovers });
  };
  const toggleApprover = id => {
    const next = selectedApprovers.includes(id) ? selectedApprovers.filter(item => item !== id) : [...selectedApprovers, id];
    onChange({ secciones: selectedSections, aprobadores: next });
  };

  return (
    <div className="space-y-3">
      <fieldset className="rounded-xl border border-slate-200 p-3">
        <legend className="px-1 text-[10px] font-bold uppercase text-slate-500">Qué se le pide</legend>
        <div className="flex flex-wrap gap-2">
          {ACCREDITATION_SECTIONS.map(section => (
            <label key={section.key} className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700">
              <input type="checkbox" checked={selectedSections.includes(section.key)} onChange={() => toggleSection(section.key)} className="h-3.5 w-3.5 accent-primary" />
              {section.label}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] text-slate-500">El minisitio muestra sólo estas pestañas. Debe quedar al menos una.</p>
      </fieldset>

      <fieldset className="rounded-xl border border-slate-200 p-3" disabled={disabledApprovers}>
        <legend className="px-1 text-[10px] font-bold uppercase text-slate-500">Aprobadores ({selectedApprovers.length})</legend>
        <p className="mb-2 text-[10px] text-slate-500">
          Usuarios de Obraxis que aprueban o rechazan sus documentos. Sin aprobadores designados, aprueba quien tenga el permiso «Aprobar» de Acreditaciones.
        </p>
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar usuario" aria-label="Buscar aprobador" className="mb-2 w-full rounded-lg border border-slate-200 p-2 text-xs" />
        <div className="max-h-40 space-y-1 overflow-y-auto">
          {filtered.length === 0 && <p className="py-2 text-center text-[10px] italic text-slate-400">Sin usuarios para mostrar.</p>}
          {filtered.map(u => (
            <label key={u.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] hover:bg-slate-50">
              <input type="checkbox" checked={selectedApprovers.includes(u.id)} onChange={() => toggleApprover(u.id)} className="h-3.5 w-3.5 accent-primary" />
              <span className="min-w-0 flex-1 truncate"><strong className="text-slate-800">{u.nombre || u.correo}</strong>{u.cargo || u.rol ? <span className="text-slate-500"> · {u.cargo || u.rol}</span> : null}</span>
            </label>
          ))}
        </div>
        {disabledApprovers && <p className="mt-1.5 text-[10px] font-bold text-amber-700">Sólo un aprobador actual o quien configura Acreditaciones puede cambiar los aprobadores.</p>}
      </fieldset>
    </div>
  );
}
