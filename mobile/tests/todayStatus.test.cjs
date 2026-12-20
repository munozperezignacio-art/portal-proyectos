const test=require('node:test');
const assert=require('node:assert/strict');
test('Inicio cuenta lo pendiente de envío y los borradores guardados en el teléfono',async()=>{
 const {summarizeToday}=await import('../src/lib/todayStatus.mjs');
 assert.deepEqual(summarizeToday(0,[]),{pending:0,drafts:0});
 assert.deepEqual(summarizeToday(2,[{status:'pending'},{status:'draft'},{status:'sent'},{status:'pending'}]),{pending:4,drafts:1});
 assert.deepEqual(summarizeToday(undefined,null),{pending:0,drafts:0});
 assert.deepEqual(summarizeToday(-3,[null,{status:'draft'}]),{pending:0,drafts:1});
});
