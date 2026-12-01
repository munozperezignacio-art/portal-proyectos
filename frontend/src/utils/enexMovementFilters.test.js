import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterFuelMovements} from './enexMovementFilters.js';
const rows=[
 {id:'a',occurred_local:'2026-09-23 16:15:27',portal:'transporte',vehicle:'2935',document:'431',station:'Colón',station_commune:'Concepción'},
 {id:'b',occurred_local:'2026-11-18T16:33:30',portal:'empresa',vehicle:'2936',assignment:{obra_id:98,centro_gestion_id:64}},
 {id:'c',occurred_local:'2026-11-18 17:33:30',portal:'transporte',vehicle:'1905'}];
test('fecha y hora descendentes sin modificar datos originales',()=>{
 assert.deepEqual(filterFuelMovements(rows).map(r=>r.id),['c','b','a']);
 assert.deepEqual(rows.map(r=>r.id),['a','b','c']);
});
test('filtros combinados e inclusivos y búsqueda',()=>{
 assert.deepEqual(filterFuelMovements(rows,{from:'2026-11-18',to:'2026-11-18',status:'pending',portal:'transporte'}).map(r=>r.id),['c']);
 assert.deepEqual(filterFuelMovements(rows,{status:'assigned',work:'98',center:'64'}).map(r=>r.id),['b']);
 for(const search of ['2935','431','COLÓN','concepción'])assert.deepEqual(filterFuelMovements(rows,{search}).map(r=>r.id),['a']);
 assert.equal(filterFuelMovements(rows,{from:'2026-12-01',to:'2026-11-01'}).length,0);
});
