import React from 'react';
import { fieldRichBlocks, runStyle } from '../utils/richText';
import './RichText.css';

// Muestra el texto de un bloque de instrucciones con su formato.
// Usa solo elementos de React (sin HTML guardado). `inline` usa <span> para ir dentro de botones.
export default function RichText({ field, className = '', inline = false }) {
  const blocks = fieldRichBlocks(field);
  const Block = inline ? 'span' : 'div';
  if (!blocks) return <Block className={`block whitespace-pre-wrap break-words ${className}`}>{field?.instructions}</Block>;
  return <Block className={`rich-text block break-words ${className}`}>
    {blocks.map((block, index) => <Block key={index} className={`rich-text-line block whitespace-pre-wrap ${block.type === 'li' ? 'relative pl-5' : ''}`}>
      {block.type === 'li' && <span aria-hidden="true" className="absolute left-1">•</span>}
      {block.runs.map((run, i) => <span key={i} style={runStyle(run)}>{run.t}</span>)}
    </Block>)}
  </Block>;
}
