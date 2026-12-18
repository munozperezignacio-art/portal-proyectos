import React, { useMemo, useState } from 'react';
import { AlertTriangle, Image as ImageIcon, PenTool } from 'lucide-react';
import { preventionDetailEntries, countDetailImages, detailAlerts } from '../utils/preventionDetail';

// Las fotos y firmas no se descargan hasta que la persona las pide.
function HiddenImages({ entry, showAll }) {
  const [open, setOpen] = useState(false);
  const Icon = entry.signature ? PenTool : ImageIcon;
  const count = entry.files.length;
  const name = entry.signature ? 'firma' : count === 1 ? 'imagen' : `${count} imágenes`;
  if (!open && !showAll) return (
    <button type="button" onClick={() => setOpen(true)} className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-primary hover:bg-slate-100 cursor-pointer">
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Ver {name}</span>
    </button>
  );
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {entry.files.map((file, index) => (
        <img key={index} src={file.src} alt={file.name} title={file.name} loading="lazy" className={entry.signature ? 'max-h-24 max-w-full' : 'max-h-64 max-w-full rounded-lg border border-slate-200'} />
      ))}
    </div>
  );
}

function Entries({ entries, showAll }) {
  return entries.map((entry, index) => entry.kind === 'heading' ? (
    <h4 key={index} className="pt-4 first:pt-0 text-[11px] font-black uppercase tracking-wider text-primary">{entry.label}</h4>
  ) : (
    entry.alert ? (
    <div key={index} data-alerta="true" className="!mt-3 rounded-xl border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50 px-3 py-2">
      <span className="text-[10px] text-amber-900 font-bold uppercase block break-words">{entry.label}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-extrabold text-amber-900">
        <span className="inline-flex items-start gap-1.5 whitespace-pre-wrap break-words">
          <span role="img" aria-label="Respuesta marcada para notificar" title="Respuesta marcada para notificar" className="shrink-0"><AlertTriangle className="w-3.5 h-3.5 mt-0.5" aria-hidden="true" /></span>
          <span>{entry.text}</span>
        </span>
        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">Genera alerta</span>
      </span>
    </div>
    ) : (
    <div key={index} className="pt-2 first:pt-0">
      <span className="text-[10px] text-slate-500 font-bold uppercase block break-words">{entry.label}</span>
      {entry.kind === 'text' && <span className="text-xs font-bold whitespace-pre-wrap break-words text-slate-800">{entry.text}</span>}
      {entry.kind === 'images' && <HiddenImages entry={entry} showAll={showAll} />}
      {entry.kind === 'rows' && (
        <div className="mt-1 divide-y divide-slate-200 rounded-xl border border-slate-200">
          {entry.rows.map((row, rowIndex) => (
            <div key={rowIndex} className="p-3 space-y-2">
              <span className="text-[9px] font-black uppercase text-slate-400 block">Registro {rowIndex + 1}</span>
              <Entries entries={row} showAll={showAll} />
            </div>
          ))}
        </div>
      )}
    </div>
  )));
}

export default function PreventionResponseAnswers({ detail }) {
  const entries = useMemo(() => preventionDetailEntries(detail), [detail]);
  const images = useMemo(() => countDetailImages(entries), [entries]);
  const alerts = useMemo(() => detailAlerts(entries), [entries]);
  const [showAll, setShowAll] = useState(false);
  return (
    <div className="space-y-3">
      {alerts.length > 0 && (
        <section aria-label="Resumen de alertas" className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <h4 className="flex items-center gap-2 text-xs font-black text-amber-900">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{alerts.length === 1 ? '1 respuesta genera alerta' : `${alerts.length} respuestas generan alerta`}</span>
          </h4>
          <ul className="mt-2 space-y-1 text-xs text-amber-900">
            {alerts.map((item, index) => (
              <li key={index} className="break-words"><span className="font-semibold">{item.label}:</span> <span className="font-extrabold">{item.text}</span></li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">Respuestas Registradas:</span>
        {images > 0 && !showAll && (
          <button type="button" onClick={() => setShowAll(true)} className="text-xs font-bold text-primary underline cursor-pointer">
            Mostrar todas las imágenes ({images})
          </button>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="p-4 text-center text-xs text-slate-400 italic">Este registro no tiene respuestas guardadas.</p>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 divide-y divide-slate-100">
          <Entries entries={entries} showAll={showAll} />
        </div>
      )}
    </div>
  );
}
