import {chromium} from 'playwright';import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});try{
const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
await page.goto('http://127.0.0.1:4181/e2e/fixtures/form-actor.html');
await page.getByLabel('RUT',{exact:true}).fill('12.345.678-5');await page.getByRole('button',{name:'Continuar',exact:true}).click();
await page.getByText('RUT: 12345678-5',{exact:true}).waitFor();assert.equal(await page.locator('input[type=date]').inputValue(),'');
await page.goto('http://127.0.0.1:4181/e2e/fixtures/form-actor.html?work');
await page.getByLabel('Tu RUT').fill('123456785');await page.getByRole('button',{name:'Continuar',exact:true}).click();
await page.getByRole('heading',{name:'No estás asignado a esta obra'}).waitFor();assert.equal(await page.getByRole('button',{name:'Registro prueba',exact:true}).count(),0);
await page.getByRole('button',{name:'Cancelar',exact:true}).click();await page.getByLabel('Tu RUT').waitFor();
await page.getByRole('button',{name:'Continuar',exact:true}).click();await page.getByRole('button',{name:'Continuar de todas maneras'}).click();await page.getByRole('button',{name:'Registro prueba',exact:true}).click();
await page.getByText('RUT: 12345678-5',{exact:true}).waitFor();
assert.equal(await page.evaluate(()=>window.requests.find(r=>r.action==='cargar').workQrContext.continuar_sin_asignacion),true);
assert.deepEqual(errors,[]);await page.screenshot({path:'tests/artifacts/form-actor-mobile.png'});
console.log('PASS browser: identity gate, readonly actor, blank date, warning cancel/continue and trusted context');
}finally{await browser.close();}
