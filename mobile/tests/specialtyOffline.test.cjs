const test=require('node:test'),assert=require('node:assert/strict');

test('Execution survives an offline restart and retries a lost response without duplicating the close',async()=>{
 const {createJournalStore}=await import('../src/lib/specialtyJournal.mjs');
 const values=new Map(),accepted=new Map();let online=false,lostResponse=true,closed=0,sequence=0;
 const storage={getItem:async key=>values.get(key),setItem:async(key,value)=>values.set(key,value)};
 const send=async(action,data)=>{
  if(!online)throw new Error('offline');
  if(!accepted.has(data.request_id)){accepted.set(data.request_id,{revision:1});if(action==='close')closed++;}
  if(lostResponse){lostResponse=false;throw new Error('response lost');}
  return accepted.get(data.request_id);
 };
 const create=scope=>createJournalStore({storage,send,uuid:()=>`request-${++sequence}`,scope});
 let journal=create('company:user:work:part');
 await journal.edit({id:'session',partida_id:1,fecha:'2026-11-28',datos:{pilas:[{element_id:'pile-2',terminada:true}]}});
 await journal.close();await assert.rejects(journal.sync(),/offline/);
 const request=(await journal.read()).inFlight.data.request_id;
 journal=create('company:user:work:part');
 assert.equal((await journal.read()).draft.datos.pilas[0].element_id,'pile-2');
 assert.equal((await create('company:other:work:part').read()).draft,undefined);
 online=true;await assert.rejects(journal.sync(),/response lost/);
 assert.equal((await journal.read()).inFlight.data.request_id,request);
 await journal.sync();await journal.sync();
 assert.equal(closed,1);assert.equal((await journal.read()).draft,undefined);
});
