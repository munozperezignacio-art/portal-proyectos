import React, { useEffect, useRef } from 'react';
import { Bold, Italic, Underline, List, RemoveFormatting } from 'lucide-react';
import { domToRichBlocks, fillEditableFromBlocks, plainToRichBlocks, richBlocksToPlain, sanitizeRichBlocks, EXEC_FONT_SIZE, EXEC_FONT_NAME, EXEC_COLOR } from '../utils/richText';
import './RichText.css';

const tool = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700 hover:bg-slate-100';
const select = 'h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700';

// Editor con barra de formato. Entrega bloques estructurados y su versión en texto plano.
export default function RichTextEditor({ value, plainText, onChange, label, placeholder }) {
  const ref = useRef(null);
  const savedRange = useRef(null);

  // Las listas de tamaño, fuente y color quitan el foco del texto: se recuerda la selección.
  const saveSelection = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && ref.current?.contains(selection.anchorNode)) savedRange.current = selection.getRangeAt(0).cloneRange();
  };
  const restoreSelection = () => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    if (savedRange.current && node.contains(savedRange.current.startContainer)) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
  };

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    fillEditableFromBlocks(node, sanitizeRichBlocks(value) || plainToRichBlocks(plainText));
    // Solo al montar: después el contenido lo maneja el navegador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const emit = () => {
    const blocks = domToRichBlocks(ref.current);
    onChange(blocks, richBlocksToPlain(blocks));
  };

  const run = (command, argument) => {
    restoreSelection();
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(command, false, argument);
    saveSelection();
    emit();
  };

  const onSelect = (command, map) => e => {
    const key = e.target.value;
    e.target.value = '';
    if (key && map[key]) run(command, map[key]);
  };

  // Al pegar se conserva solo el texto: el formato se aplica con la barra.
  const onPaste = e => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
  };

  const keep = e => e.preventDefault(); // mantiene la selección del texto al pulsar la barra

  return <div className="rounded-xl border border-slate-300 bg-white">
    <div role="toolbar" aria-label={`Formato de ${label}`} className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-1.5">
      <button type="button" title="Negrita (Ctrl+B)" aria-label="Negrita" onMouseDown={keep} onClick={() => run('bold')} className={tool}><Bold className="h-4 w-4" /></button>
      <button type="button" title="Cursiva (Ctrl+I)" aria-label="Cursiva" onMouseDown={keep} onClick={() => run('italic')} className={tool}><Italic className="h-4 w-4" /></button>
      <button type="button" title="Subrayado (Ctrl+U)" aria-label="Subrayado" onMouseDown={keep} onClick={() => run('underline')} className={tool}><Underline className="h-4 w-4" /></button>
      <button type="button" title="Lista con viñetas" aria-label="Lista con viñetas" onMouseDown={keep} onClick={() => run('insertUnorderedList')} className={tool}><List className="h-4 w-4" /></button>
      <select aria-label="Tamaño de letra" defaultValue="" onChange={onSelect('fontSize', EXEC_FONT_SIZE)} className={select}>
        <option value="" disabled>Tamaño</option>
        <option value="sm">Pequeña</option>
        <option value="md">Normal</option>
        <option value="lg">Grande</option>
        <option value="xl">Muy grande</option>
      </select>
      <select aria-label="Fuente" defaultValue="" onChange={onSelect('fontName', EXEC_FONT_NAME)} className={select}>
        <option value="" disabled>Fuente</option>
        <option value="sans">Estándar</option>
        <option value="serif">Clásica (serif)</option>
        <option value="mono">Monoespaciada</option>
      </select>
      <select aria-label="Color del texto" defaultValue="" onChange={onSelect('foreColor', EXEC_COLOR)} className={select}>
        <option value="" disabled>Color</option>
        <option value="none">Normal</option>
        <option value="primary">Color de la empresa</option>
        <option value="danger">Rojo de alerta</option>
      </select>
      <button type="button" title="Quitar formato" aria-label="Quitar formato" onMouseDown={keep} onClick={() => run('removeFormat')} className={tool}><RemoveFormatting className="h-4 w-4" /></button>
    </div>
    <div
      ref={ref}
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-placeholder={placeholder}
      contentEditable
      suppressContentEditableWarning
      onInput={() => { saveSelection(); emit(); }}
      onKeyUp={saveSelection}
      onMouseUp={saveSelection}
      onBlur={saveSelection}
      onPaste={onPaste}
      className="rich-editor min-h-48 p-3 text-sm font-normal leading-relaxed text-slate-800 focus:outline-none"
    />
    <p className="border-t border-slate-100 px-3 py-1.5 text-xs font-normal text-slate-500">Selecciona el texto y elige el formato. Al pegar se copia solo el texto.</p>
  </div>;
}
