import test from 'node:test';
import assert from 'node:assert/strict';
import {companyLogoSrc, companyLogoForPdf, validateCompanyLogoFile, withLegacyLogo} from '../src/utils/companyLogo.js';
import {loadCompanyBranding, publicBranding} from '../../supabase/functions/_shared/companyBranding.mjs';
import {renderEnexPendingEmail} from '../../supabase/functions/_shared/enexPendingEmail.mjs';

const URL_LOGO='https://wegphblwwcfidvdbdtdq.supabase.co/storage/v1/object/public/logos-empresa/EMINSG/logo-1.jpg';

function fakeDb(row){
 const calls=[];
 return {calls,from(){return{select(cols){calls.push(cols);return{eq(){return{maybeSingle:async()=>({data:cols==='logo_base64'?{logo_base64:row.logo_base64}:{...row,logo_base64:undefined},error:null})};}};}};}};
}

test('logo source prefers Storage URL and keeps base64 as fallback',()=>{
 assert.equal(companyLogoSrc({logo_url:URL_LOGO,logo_base64:'data:image/png;base64,AA'}),URL_LOGO);
 assert.equal(companyLogoSrc({logo_base64:'data:image/png;base64,AA'}),'data:image/png;base64,AA');
 assert.equal(companyLogoSrc({logo_url:'javascript:alert(1)'}),'');
 assert.equal(companyLogoSrc(null),'');
});

test('legacy base64 is only read when there is no Storage URL',async()=>{
 const withUrl=fakeDb({logo_url:URL_LOGO,logo_base64:'data:image/png;base64,AA'});
 assert.equal((await withLegacyLogo(withUrl,'EMINSG',{logo_url:URL_LOGO})).logo_url,URL_LOGO);
 assert.equal(withUrl.calls.length,0);
 const legacy=fakeDb({logo_url:null,logo_base64:'data:image/png;base64,AA'});
 assert.equal((await withLegacyLogo(legacy,'EMINSG',{logo_url:null})).logo_base64,'data:image/png;base64,AA');
});

test('edge branding loader caches and skips base64 when logo_url exists',async()=>{
 const db=fakeDb({logo_url:URL_LOGO,logo_base64:'data:image/png;base64,AA'});
 const cache=new Map();
 const a=await loadCompanyBranding(db,'EMINSG','logo_url',cache);
 const b=await loadCompanyBranding(db,'EMINSG','logo_url',cache);
 assert.equal(a,b);assert.equal(db.calls.length,1);assert.ok(!db.calls.includes('logo_base64'));
 assert.deepEqual(publicBranding({logo_url:URL_LOGO,logo_base64:'x'}),{logo_url:URL_LOGO});
 const legacy=fakeDb({logo_url:null,logo_base64:'data:image/png;base64,AA'});
 assert.equal((await loadCompanyBranding(legacy,'EMINSG')).logo_base64,'data:image/png;base64,AA');
});

test('emails link the Storage logo instead of attaching bytes',()=>{
 const sample={company:'EMINSG',name:'R',day:'2026-11-24',count:1,oldest:'2026-11-20',vehicles:[{vehicle:'T',portal:'transporte',count:1}]};
 const result=renderEnexPendingEmail(sample,{logo_url:URL_LOGO});
 assert.ok(result.html.includes(`src="${URL_LOGO}"`));
 assert.ok(!result.attachments?.length);
});

test('PDF logo accepts data URLs and rejects unknown sources; upload validation',async()=>{
 assert.equal(await companyLogoForPdf('data:image/png;base64,AA'),'data:image/png;base64,AA');
 assert.equal(await companyLogoForPdf('http://insecure/logo.png'),null);
 assert.equal(await companyLogoForPdf(''),null);
 assert.ok(validateCompanyLogoFile({type:'image/svg+xml',size:10}));
 assert.ok(validateCompanyLogoFile({type:'image/png',size:6*1024*1024}));
 assert.equal(validateCompanyLogoFile({type:'image/png',size:1000}),'');
});
