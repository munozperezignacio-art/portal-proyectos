import React from 'react';

export default function NotifiableAnswers({options = [], selected = [], onChange}) {
  return <fieldset className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
    <legend className="px-1 text-xs font-bold text-slate-700">Respuestas que generan una notificación</legend>
    <div className="flex flex-wrap gap-2">{[...new Set(options)].filter(Boolean).map(option =>
      <label key={option} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
        <input type="checkbox" checked={selected.includes(option)} onChange={e => onChange(e.target.checked ? [...selected, option] : selected.filter(v => v !== option))}/>
        {option}
      </label>)}</div>
    <p className="text-xs text-slate-500">Solo avisa a los roles con esta notificación activada. Correo: maquinaria a las 11:00; otros formularios a las 10:00 del día siguiente (Chile). Sin alternativas marcadas, no genera alertas.</p>
  </fieldset>;
}
