// Formato de texto para bloques de instrucciones de formularios.
// Se guarda como estructura (párrafos y tramos con estilos de una lista cerrada),
// nunca como HTML: así se muestra con elementos de React sin riesgo de inyectar código.

export const RICH_SIZES = { sm: 12, md: 14, lg: 18, xl: 24 };
export const RICH_FONTS = {
  sans: 'inherit',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
};
export const RICH_COLORS = { primary: 'var(--color-primary)', danger: '#be123c' };

const STYLE_KEYS = ['b', 'i', 'u'];

function cleanRun(run) {
  const text = typeof run?.t === 'string' ? run.t.replace(/\r/g, '') : '';
  if (!text) return null;
  const out = { t: text };
  for (const key of STYLE_KEYS) if (run[key] === true) out[key] = true;
  if (run.size && run.size !== 'md' && RICH_SIZES[run.size]) out.size = run.size;
  if (run.font && run.font !== 'sans' && RICH_FONTS[run.font]) out.font = run.font;
  if (run.color && RICH_COLORS[run.color]) out.color = run.color;
  return out;
}

const sameStyle = (a, b) => STYLE_KEYS.every(k => !!a[k] === !!b[k]) && a.size === b.size && a.font === b.font && a.color === b.color;

// Acepta cualquier dato guardado y devuelve solo lo permitido, con tramos vecinos iguales unidos.
export function sanitizeRichBlocks(blocks) {
  if (!Array.isArray(blocks)) return null;
  const clean = blocks.slice(0, 500).map(block => {
    const runs = [];
    for (const raw of Array.isArray(block?.runs) ? block.runs : []) {
      const run = cleanRun(raw);
      if (!run) continue;
      const last = runs[runs.length - 1];
      if (last && sameStyle(last, run)) last.t += run.t; else runs.push(run);
    }
    return { type: block?.type === 'li' ? 'li' : 'p', runs };
  });
  while (clean.length && !clean[clean.length - 1].runs.length && clean[clean.length - 1].type === 'p') clean.pop();
  return clean.length ? clean : null;
}

export function richBlocksToPlain(blocks) {
  return (sanitizeRichBlocks(blocks) || []).map(block => (block.type === 'li' ? '• ' : '') + block.runs.map(run => run.t).join('')).join('\n');
}

export function plainToRichBlocks(text) {
  return String(text || '').split('\n').map(line => ({ type: 'p', runs: line ? [{ t: line }] : [] }));
}

// Bloques con formato de un campo de instrucciones, o null si solo tiene texto plano.
export function fieldRichBlocks(field) {
  return sanitizeRichBlocks(field?.instructionsRich);
}

// Párrafos para el PDF: [texto, estilo de jsPDF, tamaño en puntos]. El PDF aplica el formato por párrafo.
const PDF_SIZES = { sm: 9, md: 10, lg: 12, xl: 14 };
export function instructionLines(field) {
  const blocks = fieldRichBlocks(field);
  if (!blocks) return [[field?.instructions, 'normal', 10]];
  return blocks.map(block => {
    const runs = block.runs.filter(run => run.t.trim());
    const all = key => runs.length > 0 && runs.every(run => run[key]);
    const style = all('b') && all('i') ? 'bolditalic' : all('b') ? 'bold' : all('i') ? 'italic' : 'normal';
    const size = Math.max(10, ...runs.map(run => PDF_SIZES[run.size] || 10));
    const text = (block.type === 'li' ? '• ' : '') + block.runs.map(run => run.t).join('');
    return [text || ' ', style, runs.some(run => run.size === 'sm') && size === 10 && runs.every(run => run.size === 'sm') ? 9 : size];
  });
}

export function runStyle(run) {
  const style = {};
  if (run.b) style.fontWeight = 700;
  if (run.i) style.fontStyle = 'italic';
  if (run.u) style.textDecoration = 'underline';
  if (run.size) style.fontSize = `${RICH_SIZES[run.size]}px`;
  if (run.font) style.fontFamily = RICH_FONTS[run.font];
  if (run.color) style.color = RICH_COLORS[run.color];
  return style;
}

// ---- Conversión desde y hacia el área editable (solo en el navegador) ----

const FONT_SIZE_TAG = { 2: 'sm', 3: 'md', 4: 'md', 5: 'lg', 6: 'xl', 7: 'xl' };
export const EXEC_FONT_SIZE = { sm: '2', md: '3', lg: '5', xl: '6' };
export const EXEC_FONT_NAME = { sans: 'obraxis-sans', serif: 'obraxis-serif', mono: 'obraxis-mono' };
export const EXEC_COLOR = { primary: '#010203', danger: '#be123c', none: '#000001' };

function sizeFromPx(value) {
  const px = parseFloat(value);
  if (!px) return undefined;
  if (px < 13) return 'sm';
  if (px < 16) return 'md';
  if (px < 21) return 'lg';
  return 'xl';
}

function fontFromName(value) {
  const name = String(value || '').toLowerCase();
  if (!name) return undefined;
  if (name.includes('serif') && !name.includes('sans')) return 'serif';
  if (name.includes('mono') || name.includes('consolas') || name.includes('courier')) return 'mono';
  return 'sans';
}

function colorFromValue(value) {
  const v = String(value || '').toLowerCase().replace(/\s/g, '');
  if (!v) return undefined;
  if (v === '#000001' || v === 'rgb(0,0,1)') return null;
  if (v === '#010203' || v === 'rgb(1,2,3)' || v.includes('--color-primary')) return 'primary';
  if (v === '#be123c' || v === 'rgb(190,18,60)') return 'danger';
  return undefined;
}

function styleFromElement(el, inherited) {
  const style = { ...inherited };
  const tag = el.tagName;
  if (tag === 'B' || tag === 'STRONG') style.b = true;
  if (tag === 'I' || tag === 'EM') style.i = true;
  if (tag === 'U') style.u = true;
  if (tag === 'FONT') {
    if (el.getAttribute('size')) style.size = FONT_SIZE_TAG[el.getAttribute('size')] || style.size;
    if (el.getAttribute('face')) style.font = fontFromName(el.getAttribute('face')) || style.font;
    const color = colorFromValue(el.getAttribute('color'));
    if (color !== undefined) style.color = color || undefined;
  }
  const css = el.style;
  if (css) {
    const weight = css.fontWeight;
    if (weight === 'bold' || Number(weight) >= 600) style.b = true;
    else if (weight === 'normal' || (weight && Number(weight) < 600)) style.b = false;
    if (css.fontStyle === 'italic') style.i = true; else if (css.fontStyle === 'normal') style.i = false;
    if (css.textDecorationLine?.includes('underline') || css.textDecoration?.includes('underline')) style.u = true;
    if (css.fontSize) style.size = sizeFromPx(css.fontSize) || style.size;
    if (css.fontFamily) style.font = fontFromName(css.fontFamily) || style.font;
    if (css.color) { const color = colorFromValue(css.color); if (color !== undefined) style.color = color || undefined; }
  }
  return style;
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE']);

export function domToRichBlocks(root) {
  const blocks = [];
  let current = null;
  const open = type => { current = { type, runs: [] }; blocks.push(current); };
  const close = () => { current = null; };
  const walk = (node, style, listItem) => {
    if (node.nodeType === 3) {
      const text = node.nodeValue.replace(/ /g, ' ').replace(/​/g, '');
      if (!text) return;
      if (!current) open(listItem ? 'li' : 'p');
      current.runs.push({ ...style, t: text });
      return;
    }
    if (node.nodeType !== 1) return;
    const tag = node.tagName;
    if (tag === 'BR') { if (!current) open(listItem ? 'li' : 'p'); close(); return; }
    const nextStyle = styleFromElement(node, style);
    if (BLOCK_TAGS.has(tag)) {
      close();
      const inList = tag === 'LI' ? true : listItem;
      if (tag === 'LI') open('li');
      for (const child of node.childNodes) walk(child, nextStyle, inList);
      if (tag === 'LI' && current && !current.runs.length && blocks[blocks.length - 1] !== current) open('li');
      close();
      return;
    }
    for (const child of node.childNodes) walk(child, nextStyle, listItem);
  };
  for (const child of root.childNodes) walk(child, {}, false);
  return sanitizeRichBlocks(blocks) || [];
}

export function fillEditableFromBlocks(root, blocks) {
  const doc = root.ownerDocument;
  root.replaceChildren();
  let list = null;
  for (const block of blocks || []) {
    let container;
    if (block.type === 'li') {
      if (!list) { list = doc.createElement('ul'); root.appendChild(list); }
      container = doc.createElement('li');
      list.appendChild(container);
    } else {
      list = null;
      container = doc.createElement('div');
      root.appendChild(container);
    }
    if (!block.runs.length) container.appendChild(doc.createElement('br'));
    for (const run of block.runs) {
      const span = doc.createElement('span');
      Object.assign(span.style, runStyle(run));
      if (run.color === 'primary') span.style.color = '#010203';
      span.textContent = run.t;
      container.appendChild(span);
    }
  }
}
