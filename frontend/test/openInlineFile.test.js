import test from 'node:test';
import assert from 'node:assert/strict';
import { isViewableDataUrl, openInlineFile } from '../src/utils/openInlineFile.js';

test('sólo se abren data URL de imágenes, PDF, Word y Excel', () => {
  assert.equal(isViewableDataUrl('data:application/pdf;base64,JVBERi0xLjQ='), true);
  assert.equal(isViewableDataUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isViewableDataUrl('data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,UEsDBA=='), true);
  for (const value of [
    'x"></iframe><script>alert(1)</script>',
    'data:application/pdf;base64,AAAA"></iframe><script>alert(1)</script>',
    'javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'https://example.com/a.pdf',
    '', null, undefined, 42,
  ]) assert.equal(isViewableDataUrl(value), false, String(value));
});

test('un valor que no es archivo no abre ninguna pestaña', () => {
  let opened = 0;
  globalThis.window = { open: () => { opened += 1; return null; } };
  try {
    assert.equal(openInlineFile('x"><script>alert(1)</script>'), false);
    assert.equal(opened, 0);
    assert.equal(openInlineFile('data:application/pdf;base64,JVBERi0xLjQ='), true);
    assert.equal(opened, 1);
  } finally { delete globalThis.window; }
});
