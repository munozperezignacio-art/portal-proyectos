import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

const plain = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Lista desplegable en la que se puede escribir para buscar.
 * `options`: [{ value, label }]. `emptyLabel` es la opción sin selección (por ejemplo, "Todos los registros").
 */
export default function SearchSelect({ value, onChange, options, emptyLabel, placeholder = 'Escribe para buscar…', ariaLabel, className = '' }) {
  const listId = useId();
  const box = useRef(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const selected = (options || []).find(option => String(option.value) === String(value));
  const shown = useMemo(() => {
    const words = plain(text).split(/\s+/).filter(Boolean);
    return (options || []).filter(option => words.every(word => plain(option.label).includes(word)));
  }, [options, text]);
  const rows = emptyLabel && !text.trim() ? [{ value: '', label: emptyLabel }, ...shown] : shown;

  useEffect(() => {
    if (!open) return undefined;
    const close = event => { if (!box.current?.contains(event.target)) { setOpen(false); setText(''); } };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const choose = option => { onChange(String(option.value)); setOpen(false); setText(''); };
  const onKeyDown = event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); setActive(index => Math.min(index + 1, rows.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(index => Math.max(index - 1, 0)); }
    else if (event.key === 'Enter' && open) { event.preventDefault(); if (rows[active]) choose(rows[active]); }
    else if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); setText(''); }
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      <input
        role="combobox" aria-label={ariaLabel} aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
        value={open ? text : selected?.label || ''}
        placeholder={open ? placeholder : emptyLabel || placeholder}
        onFocus={() => { setOpen(true); setActive(0); }}
        onClick={() => setOpen(true)}
        onChange={event => { setText(event.target.value); setOpen(true); setActive(0); }}
        onKeyDown={onKeyDown}
        className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-3 pr-14 text-xs font-bold text-slate-700 placeholder:text-slate-700 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:placeholder:font-normal focus:placeholder:text-slate-400"
      />
      {selected && !open && <button type="button" aria-label="Quitar selección" title="Quitar selección" onClick={() => onChange('')} className="absolute right-7 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"><X className="h-3.5 w-3.5" /></button>}
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
      {open && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 text-left shadow-lg">
          {rows.length === 0 ? <li className="px-3 py-2 text-xs italic text-slate-500">Nada coincide con “{text}”.</li> : rows.map((option, index) => (
            <li key={option.value === '' ? '__todos' : option.value} role="option" aria-selected={String(option.value) === String(value || '')}
              onMouseEnter={() => setActive(index)} onMouseDown={event => { event.preventDefault(); choose(option); }}
              className={`cursor-pointer px-3 py-2 text-xs ${index === active ? 'bg-slate-100' : ''} ${String(option.value) === String(value || '') ? 'font-black text-primary' : 'font-semibold text-slate-700'}`}>{option.label}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
