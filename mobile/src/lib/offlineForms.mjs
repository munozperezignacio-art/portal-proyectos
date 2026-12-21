// Pure durable outbox. A draft is never sent until Finalizar has persisted it.
export const fieldsOf=form=>Array.isArray(form?.campos)?form.campos:form?.campos?.items||[];
export const formSection=form=>form.categoria==='prevencion'?'prevencion':'operacionales';
// Persist attempts as well as successes so a failed catalogue does not poll repeatedly.
export function createDailyRefresh({storage,key,read,refresh,online,now=Date.now}){
 let flight;
 return (force=false)=>{
  if(flight)return flight;
  flight=(async()=>{
   const cached=await read();
   if(!await online())return cached;
   const attempted=Number(await storage.getItem(key)||0),done=Date.parse(cached.downloadedAt||'')||0,recent=(since,ms)=>since>0&&now()>=since&&now()-since<ms;
   // A complete download is reused for 24 h; a failed or interrupted attempt is retried after 10 minutes.
   if(!force&&(recent(done,86400000)||attempted>done&&recent(attempted,600000)))return cached;
   await storage.setItem(key,String(now()));
   return refresh();
  })().finally(()=>{flight=null;});
  return flight;
 };
}
// Downloads every form with a few requests in flight and saves progress as it goes, so an
// interrupted or partly failed download keeps what it got (and the previous copy of the rest).
export async function downloadCatalog({forms,previous=[],load,save,concurrency=4,every=8,progress=()=>{}}){
 const old=new Map(previous.map(b=>[b?.form?.id,b])),loaded=new Map(),failed=[];let next=0,since=0,saving=Promise.resolve();
 const merged=()=>forms.map(f=>loaded.get(f.id)||old.get(f.id)).filter(Boolean);
 const worker=async()=>{while(next<forms.length){const form=forms[next++];try{loaded.set(form.id,await load(form));}catch(error){failed.push({id:form.id,message:error?.message||String(error)});}
  progress(loaded.size+failed.length,forms.length);
  if(++since>=every&&next<forms.length){since=0;const snapshot=merged();saving=saving.then(()=>save(snapshot,true)).catch(()=>{});}}};
 await Promise.all(Array.from({length:Math.max(1,Math.min(concurrency,forms.length))},worker));
 await saving;const catalog=merged();await save(catalog,failed.length>0);
 return {catalog,failed};
}
export function createChunkStorage(storage,uuid){return {
 async getItem(key){const raw=await storage.getItem(key);if(!raw)return null;const manifest=JSON.parse(raw);const values=await storage.multiGet(manifest.chunks);if(values.some(([,v])=>v===null))throw new Error('El registro local está incompleto. No borres los datos de la app.');return values.map(([,v])=>v).join('');},
 async setItem(key,value){const old=await storage.getItem(key);const prefix=`${key}:${uuid()}`;const entries=[];for(let i=0;i<value.length;i+=160000)entries.push([`${prefix}:${i}`,value.slice(i,i+160000)]);await storage.multiSet(entries);await storage.setItem(key,JSON.stringify({chunks:entries.map(([k])=>k)}));if(old)await storage.multiRemove(JSON.parse(old).chunks).catch(()=>{});}
};}
export function createFormStore({storage,scope,uuid,send,now=()=>new Date().toISOString()}){
 const key=`obraxis:forms:v1:${scope}`;
 let serial=Promise.resolve(),flight;
 const run=fn=>{const next=serial.then(fn,fn);serial=next.catch(()=>{});return next;};
 const read=async()=>JSON.parse(await storage.getItem(key)||'{"catalog":[],"records":[]}');
 const write=data=>storage.setItem(key,JSON.stringify(data));
 return {
  read:()=>run(read),
  catalog:(catalog,partial=false)=>run(async()=>{const data=await read();data.catalog=catalog;if(!partial)data.downloadedAt=now();await write(data);}),
  start:(bundle,context)=>run(async()=>{const data=await read();const record={id:uuid(),bundle:JSON.parse(JSON.stringify(bundle)),context,answers:{},status:'draft',createdAt:now(),updatedAt:now()};data.records.unshift(record);await write(data);return record;}),
  edit:(id,answers,context)=>run(async()=>{const data=await read(),record=data.records.find(r=>r.id===id);if(!record||record.status!=='draft')throw new Error('Este registro ya está finalizado.');record.answers=answers;if(context)record.context=context;record.updatedAt=now();await write(data);return record;}),
  finalize:id=>run(async()=>{const data=await read(),record=data.records.find(r=>r.id===id);if(!record)throw new Error('Registro no encontrado.');if(record.status==='draft'){record.status='pending';record.finalizedAt=now();await write(data);}return record;}),
  sync:()=>{
   if(flight)return flight;
   flight=(async()=>{const records=(await run(read)).records.filter(r=>r.status==='pending');let synced=0;
    for(const record of records){try{
     const receipt=await send(record);
     if(!receipt?.id)throw new Error('El servidor no confirmó el envío.');
     await run(async()=>{const data=await read(),current=data.records.find(r=>r.id===record.id);current.status='sent';current.receipt=receipt;current.error=null;await write(data);});synced++;
    }catch(error){await run(async()=>{const data=await read(),current=data.records.find(r=>r.id===record.id);current.error=error.message||'No fue posible enviar';await write(data);});}}
    return synced;
   })().finally(()=>{flight=null;});return flight;
  }
 };
}
