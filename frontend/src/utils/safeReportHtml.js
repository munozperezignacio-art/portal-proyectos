import DOMPurify from 'dompurify';

// Keep report tables, inline styles and SVG charts, but never active documents.
// CSP also prevents remote resources and script execution in preview/print frames.
export function safeReportDocument(html, title = 'Informe Obraxis') {
  const clean = DOMPurify.sanitize(String(html || ''), {
    WHOLE_DOCUMENT: true,
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'link', 'meta', 'base', 'foreignObject'],
    FORBID_ATTR: ['srcdoc', 'action', 'formaction', 'target'],
    ADD_DATA_URI_TAGS: ['img'],
  });
  const doc = new DOMParser().parseFromString(clean, 'text/html');
  const meta = doc.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = "default-src 'none'; script-src 'none'; img-src data: https://www.obraxis.cl https://obraxis.cl; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'";
  doc.head.prepend(meta);
  doc.title = String(title);
  return '<!doctype html>' + doc.documentElement.outerHTML;
}

export function printSafeReport(html, title) {
  // No opener is exposed to report content; no document.write or inline script.
  const frame = document.createElement('iframe');
  frame.title = 'Impresión del informe';
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0';
  frame.onload = async () => {
    await frame.contentDocument?.fonts?.ready;
    if (!frame.isConnected) return;
    frame.contentWindow?.addEventListener('afterprint', () => frame.remove(), { once: true });
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  };
  frame.srcdoc = safeReportDocument(html, title);
  document.body.appendChild(frame);
  // Fallback for browsers which omit afterprint.
  setTimeout(() => frame.remove(), 120000);
  return frame;
}
