const test=require('node:test'),assert=require('node:assert/strict');
test('Catalogue refresh is daily, durable, scoped, deduplicated and manually refreshable',async()=>{
 const {createDailyRefresh}=await import('../src/lib/offlineForms.mjs');
 const memory=new Map();let clock=1800000000000,calls=0,connected=true,fail=false;
 const storage={getItem:async k=>memory.get(k),setItem:async(k,v)=>memory.set(k,v)};
 const cache={catalog:[],records:[{id:'draft',status:'draft'}]};
 const make=key=>createDailyRefresh({storage,key,read:async()=>cache,online:async()=>connected,now:()=>clock,refresh:async()=>{calls++;if(fail)throw Error('network');cache.downloadedAt=new Date(clock).toISOString();return cache;}});
 let refresh=make('user:A');
 await Promise.all([refresh(),refresh(),refresh()]);assert.equal(calls,1);
 refresh=make('user:A');clock+=86399999;await refresh();assert.equal(calls,1);
 clock++;await refresh();assert.equal(calls,2);
 await refresh(true);assert.equal(calls,3);
 connected=false;clock+=86400000;await refresh();assert.equal(calls,3);
 connected=true;fail=true;await assert.rejects(refresh(),/network/);assert.equal(calls,4);
 refresh=make('user:A');await refresh();assert.equal(calls,4,'failed automatic attempt does not loop');
 clock+=599999;await refresh();assert.equal(calls,4,'still waiting before the retry');
 clock++;await assert.rejects(refresh(),/network/);assert.equal(calls,5,'a failed attempt is retried after 10 minutes');
 fail=false;await refresh(true);assert.equal(calls,6);
 assert.deepEqual(cache.records,[{id:'draft',status:'draft'}]);
 delete cache.downloadedAt;await make('user:B')();assert.equal(calls,7,'another user gets their first download');
});
test('Only operational records contains the form editor; Prevention filters its history',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.join(__dirname,'../src',p),'utf8');
 const screen=read('app/obra/[id].tsx');
 const prevention=screen.split('\n').find(l=>l.includes("tab==='prevencion'&&"));
 assert.ok(prevention.includes('WorkPrevention'));assert.ok(!prevention.includes('OfflineWorkForms'));
 const list=read('components/OfflineWorkForms.tsx');assert.ok(!list.includes('formSection'));
 assert.match(read('components/WorkPrevention.tsx'),/\.in\('prevencion_formularios.categoria',\['prevencion','general'\]\)/);
 const sync=read('components/OfflineFormSync.tsx');assert.ok(!sync.includes('setInterval'));
 assert.ok(sync.includes('NetInfo.addEventListener'));assert.ok(sync.includes("AppState.addEventListener"));
});
test('catalog download saves progress, keeps earlier copies on failure and limits parallel requests',async()=>{
 const {downloadCatalog}=await import('../src/lib/offlineForms.mjs');
 const forms=Array.from({length:20},(_,i)=>({id:i+1}));const saves=[];let active=0,peak=0;
 const result=await downloadCatalog({forms,previous:[{form:{id:3},old:true},{form:{id:99},old:true}],concurrency:4,every:5,
  save:async(catalog,partial)=>{saves.push({size:catalog.length,partial});},
  load:async form=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,2));active--;if(form.id===3||form.id===7)throw Error('sin red');return {form:{id:form.id}};}});
 assert.ok(peak<=4&&peak>1);
 assert.deepEqual(result.failed.map(f=>f.id).sort(),[3,7]);
 assert.equal(result.catalog.length,19,'form 3 keeps its earlier copy, form 7 has none, form 99 no longer exists');
 assert.equal(result.catalog.find(b=>b.form.id===3).old,true);
 assert.ok(saves.length>1&&saves.slice(0,-1).every(s=>s.partial),'progress is saved before the end');
 assert.deepEqual(saves.at(-1),{size:19,partial:true});
 const clean=await downloadCatalog({forms:[{id:1}],load:async f=>({form:f}),save:async(c,partial)=>saves.push({size:c.length,partial})});
 assert.equal(clean.failed.length,0);assert.deepEqual(saves.at(-1),{size:1,partial:false});
});
