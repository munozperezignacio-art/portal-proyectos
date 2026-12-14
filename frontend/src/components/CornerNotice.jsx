import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

// Aviso único de los módulos: aparece en la esquina inferior derecha, sobre
// cualquier ventana. En pantallas angostas va arriba para no tapar los botones
// de guardar, que quedan abajo. Los avisos de éxito se cierran solos (más lento si el texto es largo); los errores quedan
// visibles hasta que la persona los cierra.
const SUCCESS_MS = 6000;
const MS_PER_CHARACTER = 70;

function Notice({ tone, text, onDismiss }) {
  const ok = tone === 'success';
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  return <div role={ok ? 'status' : 'alert'} data-notice={tone} className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white p-3.5 text-xs font-semibold shadow-lg animate-in fade-in duration-150 ${ok ? 'border-emerald-200 text-emerald-800' : 'border-red-200 text-red-700'}`}>
    <Icon className={`mt-px h-4 w-4 shrink-0 ${ok ? 'text-emerald-600' : 'text-red-600'}`} aria-hidden="true" />
    <span className="min-w-0 flex-1 whitespace-pre-line break-words leading-relaxed">{text}</span>
    {onDismiss && <button type="button" onClick={onDismiss} aria-label="Cerrar aviso" title="Cerrar aviso" className="shrink-0 rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-3.5 w-3.5" /></button>}
  </div>;
}

export default function CornerNotice({ success, error, onDismissSuccess, onDismissError }) {
  useEffect(() => {
    if (!success || !onDismissSuccess) return undefined;
    const timer = setTimeout(onDismissSuccess, Math.max(SUCCESS_MS, String(success).length * MS_PER_CHARACTER));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [success]);
  if (!success && !error) return null;
  return createPortal(
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[200] flex flex-col gap-2 lg:inset-x-auto lg:top-auto lg:bottom-4 lg:right-4 lg:w-96">
      {success && <Notice tone="success" text={success} onDismiss={onDismissSuccess} />}
      {error && <Notice tone="error" text={error} onDismiss={onDismissError} />}
    </div>,
    document.body,
  );
}
