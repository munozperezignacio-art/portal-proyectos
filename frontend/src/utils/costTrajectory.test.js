import test from 'node:test';
import assert from 'node:assert/strict';
import { costTrajectory } from './costTrajectory.js';
test('acumula lo real hasta el corte, lo ajusta al costo real y proyecta hasta el término',()=>{
 const t=costTrajectory({costs:[{fecha:'2026-12-01',monto:100},{fecha:'2026-12-03',monto:300},{fecha:'2026-12-20',monto:999}],cutoff:'2026-12-10',actualCost:800,finish:'2027-01-15',baseCost:2000});
 assert.deepEqual(t.actual,[{date:'2026-11-30',cost:0},{date:'2026-12-01',cost:200},{date:'2026-12-03',cost:800},{date:'2026-12-10',cost:800}]);
 assert.deepEqual(t.projected,[{date:'2026-12-10',cost:800},{date:'2027-01-15',cost:2000}]);
});
test('sin costo proyectado no inventa la recta futura',()=>{
 const t=costTrajectory({costs:[],cutoff:'2026-12-10',actualCost:0,finish:'2027-01-15',baseCost:null});
 assert.deepEqual(t.projected,[]);assert.deepEqual(t.actual,[{date:'2026-12-10',cost:0}]);
});
