import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 FILE_BUCKET, isFileRef, isDataUrl, parseFileRef, filePath, base64ToBytes, bytesToBase64, decodeDataUrl,
 storeDataUrlsDeep, removeUploaded, collectFileRefs, signFileRefs, inlineFileValues,
} from '../../supabase/functions/_shared/storedFiles.mjs';

const PNG='data:image/png;base64,iVBORw0KGgo=';
const PDF='data:application/pdf;base64,JVBERi0xLjQK';

function fakeStorage(){
 const uploads=[], removed=[];
 return {uploads,removed,storage:{from(bucket){return{
  async upload(path,bytes,opts){uploads.push({bucket,path,bytes,opts});return{error:null};},
  async remove(paths){removed.push(...paths);return{error:null};},
  async createSignedUrl(path){return{data:{signedUrl:`https://x.supabase.co/storage/v1/object/sign/${bucket}/${path}?token=t`},error:null};},
  async createSignedUrls(paths){return{data:paths.map(path=>({signedUrl:`https://x.supabase.co/storage/v1/object/sign/${bucket}/${path}?token=t`})),error:null};},
 };}}};
}

test('refs parse and reject path tricks',()=>{
 assert.deepEqual(parseFileRef(`storage://${FILE_BUCKET}/EMINSG/obras/a.png`),{bucket:FILE_BUCKET,path:'EMINSG/obras/a.png'});
 assert.equal(parseFileRef('storage://archivos-empresa/../x.png'),null);
 assert.equal(parseFileRef('https://example.com/a.png'),null);
 assert.ok(isDataUrl(PNG)); assert.ok(!isDataUrl('hola')); assert.ok(isFileRef('storage://b/p'));
});

test('file paths keep the company folder and refuse unknown types',()=>{
 assert.equal(filePath('EMINSG','checklists','image/png','u-1'),'EMINSG/checklists/u-1.png');
 assert.throws(()=>filePath('../x','checklists','image/png','u'));
 assert.throws(()=>filePath('EMINSG','otro','image/png','u'));
 assert.throws(()=>filePath('EMINSG','checklists','text/html','u'));
});

test('base64 round trip',()=>{
 const bytes=new Uint8Array([0,1,2,250,251,252,253,254,255,7]);
 assert.deepEqual([...base64ToBytes(bytesToBase64(bytes))],[...bytes]);
 assert.equal(bytesToBase64(Buffer.from('hola')),Buffer.from('hola').toString('base64'));
 assert.equal(decodeDataUrl(PDF).mime,'application/pdf');
});

test('storeDataUrlsDeep uploads every data URL once and keeps the rest',async()=>{
 const db=fakeStorage(), uploaded=[];
 const answers={foto:PNG,lista:[{firma:PNG},{texto:'ok'}],doc:PDF,n:3};
 const out=await storeDataUrlsDeep(db,{empresa:'EMINSG',modulo:'checklists',cache:new Map()},answers,uploaded);
 assert.equal(db.uploads.length,2);
 assert.equal(uploaded.length,2);
 assert.ok(isFileRef(out.foto)); assert.equal(out.lista[0].firma,out.foto);
 assert.equal(out.lista[1].texto,'ok'); assert.equal(out.n,3);
 assert.match(out.doc,/^storage:\/\/archivos-empresa\/EMINSG\/checklists\/.+\.pdf$/);
 assert.ok(!JSON.stringify(out).includes('data:'));
 assert.equal(collectFileRefs(out).size,2);
 await removeUploaded(db,uploaded);
 assert.deepEqual(db.removed,uploaded);
});

test('signFileRefs swaps refs for signed URLs without touching the original',async()=>{
 const db=fakeStorage();
 const value={foto:'storage://archivos-empresa/EMINSG/checklists/a.png',texto:'ok'};
 const signed=await signFileRefs(db,value);
 assert.match(signed.foto,/^https:\/\/.+\/sign\/archivos-empresa\/EMINSG\/checklists\/a\.png/);
 assert.equal(value.foto,'storage://archivos-empresa/EMINSG/checklists/a.png');
 assert.equal(signed.texto,'ok');
});

test('inlineFileValues turns Storage URLs into data URLs for PDFs',async()=>{
 const realFetch=globalThis.fetch;
 globalThis.fetch=async()=>new Response(new Uint8Array([104,111,108,97]),{headers:{'content-type':'image/png'}});
 try{
  const db=fakeStorage();
  const out=await inlineFileValues(db,{a:'storage://archivos-empresa/EMINSG/checklists/a.png',b:'https://x.supabase.co/storage/v1/object/sign/archivos-empresa/p.png?token=t',c:'https://otro.cl/a.png',d:PNG});
  assert.equal(out.a,'data:image/png;base64,aG9sYQ==');
  assert.equal(out.b,'data:image/png;base64,aG9sYQ==');
  assert.equal(out.c,'https://otro.cl/a.png');
  assert.equal(out.d,PNG);
 }finally{globalThis.fetch=realFetch;}
});

test('mobile copy matches the shared module',()=>{
 const shared=readFileSync(new URL('../../supabase/functions/_shared/storedFiles.mjs',import.meta.url),'utf8');
 const mobile=readFileSync(new URL('../../mobile/src/lib/storedFiles.mjs',import.meta.url),'utf8');
 assert.equal(mobile,shared);
});
