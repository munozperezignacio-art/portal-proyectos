import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,channel:process.env.PW_CHANNEL||undefined});
try {
 const page=await browser.newPage({viewport:{width:1180,height:820}});
 await page.route('https://**/*',route=>route.abort());
 await page.clock.setFixedTime(new Date('2026-12-17T18:00:00'));
 await page.goto('http://127.0.0.1:4181/e2e/fixtures/compliance-tracking.html');
 const people=page.getByRole('table',{name:'Por persona, primero quien más debe'});
 await people.waitFor();
 await page.getByRole('table',{name:'Por obra'}).getByText('Puente Sur').waitFor();
 // Primero quien más debe; la pausa de Paula no cuenta como atraso.
 const names=await people.locator('tbody tr td:first-child button').allTextContents();
 assert.deepEqual(names,['Ana Soto','Paula Díaz','Luis Rojas']);
 const paula=await people.locator('tbody tr',{hasText:'Paula Díaz'}).locator('td').allTextContents();
 assert.deepEqual(paula.slice(2,5),['7','1','9']);
 await people.getByRole('button',{name:'Ana Soto'}).click();
 await people.getByText('Sin registro: 17-12',{exact:false}).waitFor();
 if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/seguimiento-mensual.png`,fullPage:true});
 await page.getByLabel('Obra').selectOption('Puente Sur');
 assert.deepEqual(await people.locator('tbody tr td:first-child button').allTextContents(),['Paula Díaz','Luis Rojas']);
 assert.equal(await page.getByRole('table',{name:'Por obra'}).count(),0);
 console.log('PASS: seguimiento mensual por persona y obra, con pausas y detalle de atrasos');
}finally {await browser.close();}
