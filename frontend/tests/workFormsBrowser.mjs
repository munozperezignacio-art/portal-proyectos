import {chromium} from 'playwright';import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.route('https://**/*',r=>r.abort());
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/work-forms.html');
 await page.getByLabel('Tu RUT').fill('12.345.678-5');await page.getByRole('button',{name:'Continuar',exact:true}).click();
 await page.getByRole('button',{name:'Inspección de obra',exact:true}).click();
 await page.getByText('Dato asociado a la obra del QR').waitFor();assert.equal(await page.getByLabel('Obra',{exact:true}).count(),0);
 assert.equal(await page.locator('input[type=date]').inputValue(),'');
 assert((await page.evaluate(()=>window.requests.find(r=>r.action==='cargar'))).workQrContext.rut==='12.345.678-5');
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/work-forms.html?admin');await page.getByRole('button',{name:'QR de formularios de la obra',exact:true}).click();
 await page.getByRole('link',{name:'Descargar QR'}).waitFor();assert((await page.getByRole('link',{name:'Descargar QR'}).getAttribute('href')).startsWith('data:image/png'));
 await page.screenshot({path:'tests/artifacts/work-forms-qr.png'});
 console.log('PASS mobile browser: RUT, catalogue, locked work, blank required date, QR modal and download');
}finally{await browser.close();}
