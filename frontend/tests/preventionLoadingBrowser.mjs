import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();
 await page.route('https://**/*',route=>route.abort());
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/prevention-loading.html');
 await page.getByText('Registro de Inspecciones (1)',{exact:true}).waitFor();
 let calls=await page.evaluate(()=>window.calls);
 assert(!calls.some(c=>['maestro_personal','config_correos','prevencion_capacitaciones','prevencion_cumplimiento_asignaciones','prevencion_procedimientos'].includes(c.table)));
 assert(!calls.some(c=>c.table==='prevencion_respuestas'&&c.fields.includes('*')));
 await page.getByText('Registro de Inspecciones (1)',{exact:true}).click();
 await page.getByTitle('Ver detalle completo').click();
 await page.getByText('Contenido conservado',{exact:true}).waitFor();
 calls=await page.evaluate(()=>window.calls);
 assert.equal(calls.filter(c=>c.table==='prevencion_respuestas'&&c.fields.includes('*')).length,1);
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/prevention-loading.html?fail');
 await page.getByRole('alert').waitFor();
 assert.equal(await page.getByText('No hay inspecciones enviadas registradas en el sistema.').count(),0);
 await page.evaluate(()=>window.fail=false);
 await page.getByRole('button',{name:'Reintentar',exact:true}).click();
 await page.getByText('Registro de Inspecciones (1)',{exact:true}).waitFor();
 assert.equal(await page.getByRole('alert').count(),0);
 console.log('PASS: restricted role, deferred loads, single-record detail, denied request and successful retry');
}finally {await browser.close();}
