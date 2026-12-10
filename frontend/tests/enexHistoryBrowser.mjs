import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {historyDb,history} from './enexHistory.test.mjs';
import {rpc,uid} from './fixtures/enexAssignmentDb.mjs';
const origin=process.argv[2]||'http://127.0.0.1:4193';
const browser=await chromium.launch({headless:true});
await mkdir('test-results/enex-history',{recursive:true});
try{for(const owner of [1,2]){
 const db=await historyDb(),page=await browser.newPage({viewport:{width:owner===1?1280:390,height:900}}),errors=[];
 let historyFailure=false,writes=0;
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname!=='/test-enex-history')return route.continue();
  const {name,args}=req.postDataJSON();let data=null,error=null;
  try{
   if(name==='enex_my_history'){
    if(historyFailure)throw Error('Synthetic network error');
    data=await history(db,owner,args.p_company,args.p_from,args.p_through,args.p_page);
   }else{if(name==='enex_charge_center')writes++;data=await rpc(db,owner,name,args);}
  }catch(e){error={message:e.message};}
  await route.fulfill({contentType:'application/json',body:JSON.stringify({data,error})});
 });
 await page.goto(origin+'/e2e/fixtures/enex-history.html');
 await page.getByText(`Documento TEST-DOC-${owner}`,{exact:false}).waitFor();
 await page.getByLabel('Centro de gestión').selectOption('1');
 await page.getByRole('button',{name:'Guardar asignación'}).click();
 await page.getByText('No tienes cargas pendientes.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Realizadas',exact:true}).click();
 const rows=page.locator('[data-history-row]');
 await page.getByRole('rowheader').filter({hasText:`TEST-DOC-${owner}`}).waitFor();
 assert.equal(await rows.count(),1);assert.equal(writes,1);
 assert.deepEqual(await page.getByRole('columnheader').allTextContents(),['Movimiento','Litros','Monto (CLP)','Estación de servicio','Destino asignado']);
 assert.equal(await page.getByRole('button',{name:'Guardar asignación'}).count(),0);
 assert.equal(await rows.first().locator('td').nth(0).innerText(),'20,5');
 assert.match(await rows.first().locator('td').nth(1).innerText(),/^\$-?[\d.]+$/);
 assert.match(await rows.first().locator('td').nth(3).innerText(),/Obra de prueba/);
 await page.getByLabel('Carga desde',{exact:true}).fill('2026-11-25');
 await page.getByRole('button',{name:'Aplicar fechas'}).click();
 await page.getByText('No tienes asignaciones realizadas en este período.').waitFor();
 await page.getByRole('button',{name:'Ver todas'}).click();
 await rows.waitFor();
 await page.reload();await page.getByRole('button',{name:'Realizadas',exact:true}).click();await rows.waitFor();
 await page.screenshot({path:`test-results/enex-history/owner-${owner}.png`,fullPage:true});
 if(owner===2){
  const scroller=page.getByRole('region',{name:'Tabla de asignaciones realizadas'});
  const before=await page.getByRole('rowheader').boundingBox();
  assert.equal(await scroller.evaluate(e=>e.scrollWidth>e.clientWidth),true);
  await scroller.evaluate(e=>{e.scrollLeft=e.scrollWidth;});
  const after=await page.getByRole('rowheader').boundingBox();
  assert.ok(Math.abs(before.x-after.x)<2,'Movement stays visible while scrolling');
  await page.screenshot({path:'test-results/enex-history/owner-2-scrolled.png',fullPage:true});
 }
 historyFailure=true;await page.getByRole('button',{name:'Actualizar historial'}).click();await page.getByRole('alert').waitFor();
 assert.equal(await rows.count(),0);
 historyFailure=false;await page.getByRole('button',{name:'Actualizar historial'}).click();await rows.waitFor();
 assert.equal(writes,1);assert.deepEqual(errors,[]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 console.log(`PASS responsible ${owner}: assign -> personal history -> dates -> reopen -> error/retry, no additional writes`);
 await page.close();await db.close();
}}finally{await browser.close();}
