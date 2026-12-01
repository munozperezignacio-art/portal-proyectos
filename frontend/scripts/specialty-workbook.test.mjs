import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSpreadsheetEngine} from '../src/services/documentEngines.js';
import {parsePileWorkbook} from '../src/utils/specialtyWorkbook.js';

test('on-demand Excel engine preserves the pile catalog and dated history',async()=>{
  const XLSX=await loadSpreadsheetEngine();
  const book=XLSX.utils.book_new();
  const design=[null,'P-1','Etapa Ñ',100,200];
  design[12]=6;
  const advance=[null,null,new Date(2026,10,6),'P-1','Etapa Ñ','Equipo 1',12];
  advance[8]=3.24;advance[10]=6;
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Catálogo'],design]),'DISEÑO');
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Avance'],[],[],advance]),'AVANCE');
  const result=await parsePileWorkbook(XLSX.write(book,{type:'array',bookType:'xlsx'}));
  assert.deepEqual(result.stages,['Etapa Ñ']);
  assert.equal(result.catalog[0].numero,'P-1');
  assert.equal(result.catalog[0].longitud_diseno,6);
  assert.equal(result.history[0].fecha,'2026-11-06');
  assert.equal(result.history[0].volumen,3.24);
});

test('async Excel import still rejects workbooks without coordinate columns',async()=>{
  const XLSX=await loadSpreadsheetEngine();
  const book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Otro formato']]),'Otra');
  await assert.rejects(parsePileWorkbook(XLSX.write(book,{type:'array',bookType:'xlsx'})),/No se encontraron las columnas/);
});
