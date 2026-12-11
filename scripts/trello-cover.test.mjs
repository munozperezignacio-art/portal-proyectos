import test from 'node:test';
import assert from 'node:assert/strict';
import {syncCurveCover} from '../supabase/functions/sincronizar-trello/cover.mjs';
import {calculatePilotSnapshot} from '../supabase/functions/sincronizar-trello/source.mjs';
import {curveSvg} from '../supabase/functions/sincronizar-trello/curveSvg.mjs';
import {LONCO_TRELLO_PILOT as target} from '../supabase/functions/_shared/trelloSync.mjs';
const snapshot={company:'EMINSG',workId:32,workName:'Lonco <prueba>',cutoff:'2026-11-04',curve:[{date:'2026-11-03',planned:50,real:30},{date:'2026-11-04',planned:70,real:50},{date:'2026-11-05',planned:100,real:null}]};
function fixture(){
  const attachments=[{id:'111111111111111111111111',name:'image.png',isUpload:true,mimeType:'image/png'}];
  let cover=null,uploads=0,failCover=false;const removed=[];
  const fetchImpl=async(url,options)=>{
    let data={};const path=new URL(url).pathname;
    if(options.method==='POST'){
      uploads++;data={id:String(uploads).padStart(24,'0'),name:options.body.get('name'),mimeType:'image/png',isUpload:true,date:`2026-11-${String(uploads).padStart(2,'0')}`};attachments.push(data);
      assert.equal(options.headers['Content-Type'],undefined);assert.equal(options.body.get('file').type,'image/png');
    }else if(options.method==='PUT') {if(failCover)return {ok:false,status:500};cover=JSON.parse(options.body).idAttachmentCover;}
    else if(options.method==='DELETE'){const id=path.split('/').at(-1);removed.push(id);attachments.splice(attachments.findIndex(a=>a.id===id),1);}
    else if(path.endsWith('/attachments'))data=attachments;
    else data={idBoard:target.boardId,closed:false,idAttachmentCover:cover};
    return {ok:true,status:200,json:async()=>structuredClone(data)};
  };
  return {fetchImpl,attachments,removed,uploads:()=>uploads,fail:()=>{failCover=true;},recover:()=>{failCover=false;}};
}
const run=(f,extra={})=>syncCurveCover({snapshot,key:'key',token:'token',dryRun:false,fetchImpl:f.fetchImpl,render:async()=>new Uint8Array([137,80,78,71]),...extra});
test('curve uses source dates, excludes future actual progress and retains planned completion',()=>{
 const s=calculatePilotSnapshot({id:32,empresa:'EMINSG',nombre:'Test',fecha_inicio_real:'2026-11-02'},[{partida:'A',cantidad_presupuestada:100,costo_por_dia:10,rendimiento_meta:10}],
 [{partida:'A',cantidad:30,created_at:'2026-11-03T12:00:00Z'},{partida:'A',cantidad:70,created_at:'2026-11-10T12:00:00Z'}],'2026-11-04');
 assert.equal(s.progressPercent,30);assert.equal(s.curve.find(p=>p.date==='2026-11-04').real,30);assert.equal(s.curve.at(-1).real,null);assert.equal(s.curve.at(-1).planned,100);
 assert.match(curveSvg(snapshot),/Lonco &lt;prueba&gt;/);
});
test('dry run never renders or uploads',async()=>{const f=fixture();await run(f,{dryRun:true,render:()=>{throw Error('unexpected');}});assert.equal(f.uploads(),0);});
test('identical snapshots reuse attachment and verify cover',async()=>{const f=fixture();assert.equal((await run(f)).uploaded,true);assert.equal((await run(f)).uploaded,false);assert.equal(f.uploads(),1);});
test('failure after upload is repaired without another upload',async()=>{const f=fixture();f.fail();await assert.rejects(run(f));f.recover();assert.equal((await run(f)).uploaded,false);assert.equal(f.uploads(),1);});
test('keeps prior generated cover and preserves unrelated user attachments',async()=>{
 const f=fixture();await run(f);await run(f,{snapshot:{...snapshot,workName:'v2'}});await run(f,{snapshot:{...snapshot,workName:'v3'}});
 assert.equal(f.removed.length,1);assert.ok(f.attachments.some(a=>a.name==='image.png'));assert.equal(f.attachments.length,3);
});
