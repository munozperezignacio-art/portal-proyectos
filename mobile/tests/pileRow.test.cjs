const test=require('node:test');
const assert=require('node:assert/strict');
const load=()=>import('../src/lib/pileRow.mjs');
test('La pila terminada se pliega y se puede volver a abrir',async()=>{
 const {pileExpanded}=await load();
 assert.equal(pileExpanded({terminada:false}),true);
 assert.equal(pileExpanded({terminada:true}),false);
 assert.equal(pileExpanded({terminada:true},true),true);
 assert.equal(pileExpanded({terminada:false},false),false);
});
test('BST/CST y comentario por pila: presencia, avisos y resumen',async()=>{
 const {hasPileControl,hasPileComment,pileControlIssue,pileSummary}=await load();
 assert.equal(hasPileControl({paladas:'8'}),false);
 assert.equal(hasPileControl({tipo_control:'BST'}),true);
 assert.equal(hasPileComment({observaciones:'  '}),false);
 assert.equal(hasPileComment({observaciones:'Roca a 3 m'}),true);
 assert.equal(pileControlIssue({}),'');
 assert.match(pileControlIssue({deformacion:'0.2'}),/BST o CST/);
 assert.match(pileControlIssue({tipo_control:'CST',deformacion:'0.2'}),/profundidad/);
 assert.equal(pileControlIssue({tipo_control:'CST',deformacion:'0.2',profundidad_control:'1.5'}),'');
 assert.equal(pileSummary({paladas:'8',longitud:'6',tipo_control:'BST'},'2,4 m³'),'8 paladas · 6 m · 2,4 m³ · BST');
 assert.equal(pileSummary({}),'Sin datos todavía');
});
