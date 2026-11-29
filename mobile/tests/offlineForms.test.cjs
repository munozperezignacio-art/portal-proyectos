const test=require('node:test'),assert=require('node:assert/strict');
test('Bundled form rules stay identical to the web/server rules',()=>{
 const fs=require('node:fs'),path=require('node:path');const server=path.resolve(__dirname,'../../supabase/functions/_shared/formFields.mjs');
 if(fs.existsSync(server))assert.equal(fs.readFileSync(path.resolve(__dirname,'../src/lib/formRules.mjs'),'utf8').replace(/\r\n/g,'\n').trim(),fs.readFileSync(server,'utf8').replace(/\r\n/g,'\n').trim());
});
test('Large photo records use small chunks and a failed save preserves the previous manifest',async()=>{
 const {createChunkStorage}=await import('../src/lib/offlineForms.mjs');const map=new Map();let fail=false,n=0;
 const native={getItem:async k=>map.get(k)||null,setItem:async(k,v)=>map.set(k,v),multiGet:async keys=>keys.map(k=>[k,map.get(k)||null]),multiSet:async entries=>{for(const[k,v]of entries){assert.ok(v.length<=160000);map.set(k,v);if(fail)throw Error('disk full');}},multiRemove:async keys=>keys.forEach(k=>map.delete(k))};
 const storage=createChunkStorage(native,()=>String(++n)),large='foto'.repeat(900000);
 await storage.setItem('record',large);assert.equal(await storage.getItem('record'),large);
 fail=true;await assert.rejects(storage.setItem('record','replacement'),/disk full/);assert.equal(await storage.getItem('record'),large);
});
test('Offline forms preserve snapshots, images, scope and exact submission after restart/lost receipt',async()=>{
 const {createFormStore}=await import('../src/lib/offlineForms.mjs');
 const memory=new Map(),receipts=new Map();let n=0,online=false,lose=true;
 const storage={getItem:async k=>memory.get(k),setItem:async(k,v)=>memory.set(k,v)};
 const send=async r=>{if(!online)throw new Error('offline');if(!receipts.has(r.id))receipts.set(r.id,{id:receipts.size+1});if(lose){lose=false;throw new Error('lost response');}return receipts.get(r.id);};
 const make=scope=>createFormStore({scope,storage,send,uuid:()=>String(++n)});
 let store=make('company:user');const bundle={form:{id:1,revision:1,campos:[{id:'a',type:'text'}]},mobile_snapshot:{payload:'signed'}};
 await store.catalog([bundle]);const draft=await store.start(bundle,{workId:1});
 await store.edit(draft.id,{a:'Respuesta',photo:'data:image/jpeg;base64,abc',signature:'data:image/png;base64,def'});
 await store.sync();assert.equal(receipts.size,0,'Drafts never auto-submit');
 await store.catalog([{...bundle,form:{...bundle.form,revision:2}},{form:{id:2}}]);
 await store.finalize(draft.id);await store.finalize(draft.id);await store.sync();
 store=make('company:user');let data=await store.read();assert.equal(data.catalog.length,2);assert.equal(data.records[0].bundle.form.revision,1);assert.equal(data.records[0].status,'pending');assert.equal(data.records[0].answers.signature,'data:image/png;base64,def');
 assert.equal((await make('company:other').read()).records.length,0);
 online=true;await store.sync();assert.equal((await store.read()).records[0].status,'pending');
 await Promise.all([store.sync(),store.sync()]);assert.equal(receipts.size,1);assert.equal((await store.read()).records[0].status,'sent');
 await assert.rejects(store.edit(draft.id,{}),/finalizado/);
});
test('Required, conditional and repeatable fields use the web validation rules offline',async()=>{
 const {validateFormAnswers}=await import('../src/lib/formRules.mjs');
 const fields=[{id:'status',type:'radio',options:['Sí','No']},{id:'detail',type:'text',required:true,showWhen:{fieldId:'status',equals:'No'}},{id:'people',type:'repeater',subFields:[{id:'name',label:'Nombre',type:'text',required:true}]}];
 assert.equal(validateFormAnswers(fields,{status:'Sí'}).length,0);
 assert.equal(validateFormAnswers(fields,{status:'No',people:[{}]}).length,2);
});
