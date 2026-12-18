// Diseño único de los PDF operacionales (formularios, checklists y reportes de
// maquinaria). Toma como base el reporte de maquinaria: encabezado corporativo
// de tres columnas, bandas de sección numeradas, tarjetas "etiqueta sobre
// valor" y pie con paginación. El texto se mide antes de dibujarse y los
// valores largos continúan en la página siguiente: nunca se recorta un dato.

const INK = [30, 41, 59];
const MUTED = [100, 116, 139];
const LINE = [203, 213, 225];
const BAND = [241, 245, 249];
const SOFT = [248, 250, 252];

export const PDF_PAGE = { left: 16, width: 178, top: 47, bottom: 275 };

const pad2 = n => String(n).padStart(2, '0');

// 2026-12-11 → 11-12-2026. Otros valores se devuelven tal cual.
export function pdfDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  return match ? `${match[3]}-${match[2]}-${match[1]}` : String(value || '');
}

// Marca de tiempo ISO → "11-12-2026 22:46" en hora de Chile.
export function pdfDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(date).map(p => [p.type, p.value]));
    return `${parts.day}-${parts.month}-${parts.year} ${parts.hour}:${parts.minute}`;
  } catch {
    return `${pad2(date.getDate())}-${pad2(date.getMonth() + 1)}-${date.getFullYear()} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }
}

/**
 * header: { logo, company, kicker, title, subtitle, meta: [[etiqueta, valor]] }
 * footer: texto del pie izquierdo.
 */
export function createPdfKit(doc, { header: head, footer }) {
  const { left, width, top, bottom } = PDF_PAGE;
  const right = left + width;
  let y = top;

  const font = (size = 9, bold = false, color = INK) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size); doc.setTextColor(...color);
  };
  const format = value => typeof value === 'number' ? value.toLocaleString('es-CL', { maximumFractionDigits: 3 }) : String(value ?? 'No informado');
  const lines = (value, w, size = 9, bold = false) => { font(size, bold); return doc.splitTextToSize(format(value), w); };

  // Ajusta el tamaño de letra hasta que el texto quepa en el número de líneas.
  const fit = (value, w, size, maxLines, bold, min = 6) => {
    let s = size, out = lines(value, w, s, bold);
    while (out.length > maxLines && s > min) { s -= 0.5; out = lines(value, w, s, bold); }
    return { size: s, lines: out.slice(0, maxLines) };
  };

  const drawHeader = () => {
    const hTop = 14, hHeight = 26, mid = hTop + hHeight / 2;
    const c1 = left + 42, c2 = right - 44;
    doc.setDrawColor(...LINE); doc.setLineWidth(0.25);
    doc.rect(left, hTop, width, hHeight); doc.line(c1, hTop, c1, hTop + hHeight); doc.line(c2, hTop, c2, hTop + hHeight);
    doc.setFillColor(...SOFT); doc.rect(c2, hTop, right - c2, hHeight, 'F'); doc.rect(left, hTop, width, hHeight);
    // Logo: escalado dentro de su casilla, centrado y sin deformar.
    const logoCenter = left + (c1 - left) / 2;
    let logoDrawn = false;
    if (head.logo) {
      try {
        const image = doc.getImageProperties(head.logo);
        const scale = Math.min(34 / image.width, 18 / image.height);
        doc.addImage(head.logo, image.fileType || 'PNG', logoCenter - image.width * scale / 2, mid - image.height * scale / 2, image.width * scale, image.height * scale);
        logoDrawn = true;
      } catch { /* Un logo inválido nunca se reemplaza por el de otra empresa. */ }
    }
    if (!logoDrawn) {
      const name = fit(head.company || 'Empresa', 34, 9, 4, true, 3);
      font(name.size, true); doc.text(name.lines, logoCenter, mid - (name.lines.length - 1) * name.size * 0.2, { align: 'center' });
    }
    // Título central, centrado verticalmente según cuántas líneas ocupe.
    const center = c1 + (c2 - c1) / 2, textWidth = c2 - c1 - 8;
    const title = fit(String(head.title || '').toUpperCase(), textWidth, 10, 3, true, 7);
    const subtitle = head.subtitle ? fit(head.subtitle, textWidth, 7.5, 1, false, 6) : null;
    const block = [[head.kicker || 'REGISTRO OPERACIONAL DIGITAL', 6.5, false, MUTED, 3.6], ...title.lines.map(l => [l, title.size, true, INK, title.size * 0.42]), ...(subtitle ? subtitle.lines.map(l => [l, subtitle.size, false, MUTED, 3.8]) : [])];
    let ty = mid - block.reduce((s, b) => s + b[4], 0) / 2 + 2.6;
    for (const [text, size, bold, color, step] of block) { font(size, bold, color); doc.text(text, center, ty, { align: 'center' }); ty += step; }
    // Metadatos del documento: registro, fecha, código y revisión.
    const meta = (head.meta || []).filter(([, v]) => v !== undefined && v !== null && v !== '');
    let my = mid - (meta.length - 1) * 2.4 + 1;
    for (const [label, value] of meta) {
      const text = `${label}: ${value}`;
      font(7, false, INK); if (doc.getTextWidth(text) > 38) doc.setFontSize(7 * 38 / doc.getTextWidth(text));
      doc.text(text, c2 + 3, my); my += 4.8;
    }
    y = top;
  };

  const newPage = () => { doc.addPage(); drawHeader(); };
  const ensure = h => { if (y + h > bottom) newPage(); };

  let sectionCount = 0;
  // Banda de sección numerada. Pide espacio para que el título no quede huérfano.
  const section = (label, { numbered = true } = {}) => {
    const text = numbered ? `${pad2(++sectionCount)}  ${String(label).toUpperCase()}` : String(label).toUpperCase();
    const heading = lines(text, width - 8, 9, true);
    const h = 5 + heading.length * 4;
    ensure(h + 26);
    if (y > top) y += 2;
    doc.setFillColor(...BAND); doc.setDrawColor(...LINE);
    doc.rect(left, y, width, h, 'FD'); font(9, true);
    doc.text(heading, left + 4, y + 5.6, { lineHeightFactor: 1.25 }); y += h + 3;
  };

  // Subtítulo dentro de una sección (p. ej. el nombre de una tabla de chequeo).
  const subheading = label => {
    const heading = lines(label, width, 8.5, true);
    ensure(heading.length * 4 + 18);
    font(8.5, true, [20, 38, 66]); doc.text(heading, left, y + 3.5, { lineHeightFactor: 1.25 }); y += heading.length * 4 + 2;
  };

  // Valor largo a todo el ancho: se pagina por bloques de líneas.
  const note = (label, value) => {
    const pending = lines(value, width - 8);
    const labelLines = lines(label, width - 8, 7.5, true);
    let continued = false;
    while (pending.length) {
      ensure(labelLines.length * 3.5 + 14);
      const count = Math.max(1, Math.floor((bottom - y - 9 - labelLines.length * 3.5) / 4.3));
      const chunk = pending.splice(0, count), h = 8 + labelLines.length * 3.5 + chunk.length * 4.3;
      doc.setDrawColor(...LINE); doc.rect(left, y, width, h);
      font(7.5, true, MUTED); doc.text(continued ? [`${labelLines[0]} (continuación)`] : labelLines, left + 4, y + 5, { lineHeightFactor: 1.3 });
      font(); doc.text(chunk, left + 4, y + 7 + (continued ? 1 : labelLines.length) * 3.5, { lineHeightFactor: 1.35 });
      y += h + 3; continued = true;
    }
  };

  // Fila de tarjetas "etiqueta sobre valor" (1 a 3 columnas).
  const cells = entries => {
    if (!entries.length) return;
    const gap = 4, w = (width - gap * (entries.length - 1)) / entries.length;
    const measured = entries.map(([label, value]) => ({ label: lines(label, w - 8, 7.5, true), value: lines(value, w - 8) }));
    const h = Math.max(...measured.map(c => 8 + c.label.length * 3.5 + c.value.length * 4.3));
    if (h > 90) { for (const [label, value] of entries) note(label, value); return; }
    ensure(h);
    measured.forEach((c, i) => {
      const x = left + i * (w + gap);
      doc.setDrawColor(...LINE); doc.rect(x, y, w, h);
      font(7.5, true, MUTED); doc.text(c.label, x + 4, y + 5, { lineHeightFactor: 1.3 });
      font(); doc.text(c.value, x + 4, y + 7 + c.label.length * 3.5, { lineHeightFactor: 1.35 });
    });
    y += h + 3;
  };

  // Párrafo libre (instrucciones, avisos).
  const paragraph = (text, { size = 9, style = 'normal' } = {}) => {
    const apply = () => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...INK); };
    apply();
    for (const line of doc.splitTextToSize(String(text ?? ''), width)) {
      const step = Math.max(4.4, size * 0.5);
      ensure(step); apply(); doc.text(line, left, y + size * 0.36); y += step;
    }
    y += 1.5;
  };

  // Tabla con encabezado repetido al cambiar de página.
  const table = ({ title, columns, widths, rows, onNewPage }) => {
    const wrap = (cellsRow, bold) => cellsRow.map((value, i) => lines(value, widths[i] - 4, 8, bold));
    const rowHeight = cellLines => 4.5 + Math.max(1, ...cellLines.map(c => c.length)) * 3.5;
    const draw = (cellLines, head, marks) => {
      const h = rowHeight(cellLines); let x = left;
      cellLines.forEach((ls, i) => {
        doc.setDrawColor(...LINE); doc.setFillColor(...(head ? BAND : [255, 255, 255]));
        doc.rect(x, y, widths[i], h, 'FD');
        font(8, head || (marks && i > 0), head ? INK : [15, 23, 42]);
        doc.text(ls, i ? x + widths[i] / 2 : x + 2, y + 4.4, { align: i ? 'center' : 'left', lineHeightFactor: 1.2 });
        x += widths[i];
      });
      y += h;
    };
    const header = wrap(columns, true);
    const start = () => { if (title) subheading(title); draw(header, true); };
    rows.forEach((row, i) => {
      const cellLines = wrap(row, false);
      if (i === 0) { ensure((title ? 8 : 0) + rowHeight(header) + rowHeight(cellLines)); start(); }
      else if (y + rowHeight(cellLines) > bottom) { newPage(); onNewPage?.(); start(); }
      draw(cellLines, false, true);
    });
    y += 4;
  };

  // Imagen (foto o firma) en una tarjeta con su etiqueta; se ajusta sin deformar.
  const image = (label, data, { maxWidth = width - 8, maxHeight = 80, caption } = {}) => {
    let props = null;
    try { props = data && doc.getImageProperties(data); } catch { props = null; }
    const labelLines = lines(label, maxWidth <= 80 ? (width - 4) / 2 - 8 : width - 8, 7.5, true);
    const captionLines = caption ? lines(caption, maxWidth <= 80 ? (width - 4) / 2 - 8 : width - 8, 8) : [];
    if (!props) { note(label, caption ? `${caption} · imagen no disponible` : 'Imagen no disponible'); return; }
    const scale = Math.min(maxWidth / props.width, maxHeight / props.height, 1);
    const w = props.width * scale, ih = props.height * scale;
    const h = 9 + labelLines.length * 3.5 + ih + captionLines.length * 4;
    // Firmas e imágenes pequeñas usan media tarjeta para no dejar un recuadro vacío.
    const boxWidth = maxWidth <= (width - 4) / 2 - 8 ? (width - 4) / 2 : width;
    ensure(h);
    doc.setDrawColor(...LINE); doc.rect(left, y, boxWidth, h);
    font(7.5, true, MUTED); doc.text(labelLines, left + 4, y + 5, { lineHeightFactor: 1.3 });
    const iy = y + 6 + labelLines.length * 3.5;
    try { doc.addImage(data, props.fileType || 'PNG', left + 4, iy, w, ih); } catch { /* Se mantiene la tarjeta con su etiqueta. */ }
    if (captionLines.length) { font(8, false, MUTED); doc.text(captionLines, left + 4, iy + ih + 4); }
    y += h + 3;
  };

  const space = h => { y += h; };

  const finish = () => {
    const total = doc.getNumberOfPages();
    for (let page = 1; page <= total; page++) {
      doc.setPage(page); doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(left, 282, right, 282);
      font(7, false, MUTED); doc.text(doc.splitTextToSize(footer || 'Generado desde Obraxis', width - 30)[0], left, 288);
      doc.text(`Página ${page} de ${total}`, right, 288, { align: 'right' });
    }
    return doc;
  };

  drawHeader();
  return { section, subheading, note, cells, paragraph, table, image, space, ensure, finish, lines, get y() { return y; } };
}
