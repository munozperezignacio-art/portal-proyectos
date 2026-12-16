import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeRichBlocks, richBlocksToPlain, instructionLines, runStyle, fieldRichBlocks } from './richText.js';
import { fillSections } from '../components/fillSections.mjs';

test('rich text keeps only allowed styles and merges equal runs', () => {
  const blocks = sanitizeRichBlocks([
    { type: 'p', runs: [{ t: 'Hola ', b: true }, { t: 'mundo', b: true }, { t: '!', size: 'huge', font: 'Comic', color: 'red', onclick: 'x' }] },
    { type: 'script', runs: [{ t: 'uno', i: true, size: 'xl', font: 'serif', color: 'primary' }] },
    { type: 'p', runs: [] },
  ]);
  assert.deepEqual(blocks, [
    { type: 'p', runs: [{ t: 'Hola mundo', b: true }, { t: '!' }] },
    { type: 'p', runs: [{ t: 'uno', i: true, size: 'xl', font: 'serif', color: 'primary' }] },
  ]);
  assert.equal(sanitizeRichBlocks('no'), null);
  assert.equal(fieldRichBlocks({ instructions: 'texto' }), null);
});

test('plain text and PDF lines follow the formatted blocks', () => {
  const blocks = [{ type: 'p', runs: [{ t: 'Atención', b: true, size: 'lg' }] }, { type: 'li', runs: [{ t: 'Usar casco' }] }, { type: 'p', runs: [] }, { type: 'p', runs: [{ t: 'nota', i: true, size: 'sm' }] }];
  assert.equal(richBlocksToPlain(blocks), 'Atención\n• Usar casco\n\nnota');
  assert.deepEqual(instructionLines({ instructionsRich: blocks }), [['Atención', 'bold', 12], ['• Usar casco', 'normal', 10], [' ', 'normal', 10], ['nota', 'italic', 9]]);
  assert.deepEqual(instructionLines({ instructions: 'solo texto' }), [['solo texto', 'normal', 10]]);
});

test('text sizes never go below 12 px', () => {
  for (const size of ['sm', 'md', 'lg', 'xl']) assert.ok(parseFloat(runStyle({ t: 'a', size }).fontSize) >= 12);
});

test('section elements group the following questions', () => {
  const groups = [
    { field: { id: 1, type: 'heading', label: 'Revisión del cable' } },
    { field: { id: 2, type: 'radio', label: '¿Cable cortado?' } },
    { field: { id: 3, type: 'heading', label: 'Observaciones' } },
    { field: { id: 4, type: 'instructions', label: 'Indicaciones' } },
    { field: { id: 5, type: 'textarea', label: 'Otra · Detalle' } },
  ];
  const out = fillSections(groups);
  assert.deepEqual(out.map(item => item.heading || item.shortLabel), ['Revisión del cable', '¿Cable cortado?', 'Observaciones', 'Indicaciones', 'Otra', 'Detalle']);
});
