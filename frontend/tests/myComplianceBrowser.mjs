import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base='http://127.0.0.1:4181/e2e/fixtures/my-compliance.html';
const browser=await chromium.launch({headless:true,channel:process.env.PW_CHANNEL||undefined});
try {
 const page=await browser.newPage({viewport:{width:1180,height:760}});
 await page.route('https://**/*',route=>route.abort());
 // Un miércoles a media tarde: el diario ya venció y los mensuales siguen en plazo.
 await page.clock.setFixedTime(new Date('2026-12-16T15:00:00'));
 await page.goto(base);
 const section=page.getByRole('region',{name:'Mis cumplimientos de prevención'});
 await section.waitFor();
 assert.equal(await section.getByText('3 por hacer',{exact:true}).count(),1);
 // Primero lo atrasado; lo completado al final.
 assert.deepEqual(await section.locator('span.rounded-full').allTextContents(),['Atrasado','Pendiente','Pendiente','Completado']);
 assert.equal(await section.getByRole('button',{name:'Realizar ahora'}).count(),2);
 assert.equal(await section.getByRole('button',{name:'Realizar nuevamente'}).count(),1);
 assert.equal(await section.getByText('El formulario todavía no está publicado. Avisa a Prevención.').count(),1);
 // El enlace lleva el formulario y la asignación que se debe marcar.
 await page.route('**/*prevencion_form=*',route=>route.fulfill({contentType:'text/html',body:'ok'}));
 await section.getByRole('button',{name:'Realizar ahora'}).first().click();
 await page.waitForURL(/prevencion_form=tok9&asignacion=11$/);
 if(process.env.SHOTS){
  await page.goto(base);await section.waitFor();await page.screenshot({path:`${process.env.SHOTS}/mis-cumplimientos-web.png`});
  await page.setViewportSize({width:390,height:820});await page.screenshot({path:`${process.env.SHOTS}/mis-cumplimientos-web-celular.png`,fullPage:true});
 }
 await page.goto(base+'?vacio');
 await page.getByRole('region',{name:'Módulos'}).waitFor();
 assert.equal(await page.getByRole('region',{name:'Mis cumplimientos de prevención'}).count(),0);
 console.log('PASS: Inicio muestra los cumplimientos asignados sin módulo de Prevención y los oculta si no hay');
}finally {await browser.close();}
