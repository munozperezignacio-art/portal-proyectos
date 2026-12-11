import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import X from 'xlsx-js-style';
import {exportDb,snapshot} from './enexAssignmentsExport.test.mjs';
const origin=process.argv[2]||'http://127.0.0.1:4194';
const browser=await chromium.launch({headless:true});
await mkdir('test-results/enex-export',{recursive:true});
try{for(const width of [1280,390]){
 const db=await exportDb(),page=await browser.newPage({viewport:{width,height:900}}),errors=[];
 let fail=false,exportCalls=0,downloads=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('download',()=>downloads++);
 const before=(await db.query('select * from enex_assignments')).rows;
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname!=='/test-enex-export')return route.continue();
  const {name,args}=req.postDataJSON();let data=null,error=null;
  try{
   if(name==='table'){
    if(args.table==='enex_movements')data=(await snapshot(db)).rows.map(r=>({...r,kind:'Carga',enex_assignments:r.assignment?[r.assignment]:[]}));
    else if(args.table==='obras')data=[{id:1,nombre:'Obra de prueba',centro_gestion_id:3}];
    else if(args.table==='facturacion_centros_gestion')data=[{id:1,codigo:'001',nombre:'Obra de prueba',activo:true}];
    else throw Error('Unexpected table '+args.table);
   }else if(name==='enex_assignments_export'){
    exportCalls++;if(fail)throw Error('No se pudo preparar la descarga.');
    data=await snapshot(db,1,args.p_company,args.p_ids);
   }else throw Error('Unexpected RPC '+name);
  }catch(e){error={message:e.message};}
  await route.fulfill({contentType:'application/json',body:JSON.stringify({data,error})});
 });
 await page.goto(origin+'/e2e/fixtures/enex-export.html');
 const button=page.getByRole('button',{name:'Descargar asignaciones',exact:true});
 await page.getByText('2 de 2 movimientos',{exact:false}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Responsables',exact:true}).count(),0);
 async function download(expectedRows,label){
  const event=page.waitForEvent('download');await button.click();const file=await event;
  assert.match(file.suggestedFilename(),/^Asignaciones_ENEX_EMINSG_\d{4}-\d{2}-\d{2}\.xlsx$/);
  const path=`test-results/enex-export/${width}-${label}.xlsx`;await file.saveAs(path);
  const wb=X.read(await readFile(path),{type:'buffer'}),rows=X.utils.sheet_to_json(wb.Sheets.Movimientos);
  assert.equal(rows.length,expectedRows);return {wb,rows};
 }
 const all=await download(2,'todos');
 assert.equal(all.wb.Sheets.Resumen.B11.v,2);assert.equal(all.wb.Sheets.Resumen.C11.v,41);
 assert.equal(all.rows.find(r=>r.Estado==='Asignado')['Asignado por'],'Quien Asignó');
 await page.getByRole('combobox',{name:/Estado de asignación/}).selectOption('pending');
 const pending=await download(1,'pendientes');assert.equal(pending.rows[0].Estado,'Pendiente');
 await page.getByRole('combobox',{name:/Estado de asignación/}).selectOption('assigned');
 assert.equal((await download(1,'asignados')).rows[0].Estado,'Asignado');
 await page.getByLabel('Buscar vehículo, boleta o estación').fill('no existe');assert.equal(await button.isDisabled(),true);
 await page.getByRole('button',{name:'Limpiar filtros',exact:true}).click();
 await page.getByLabel('Desde',{exact:true}).fill('2026-12-01');await page.getByLabel('Hasta',{exact:true}).fill('2026-11-01');assert.equal(await button.isDisabled(),true);
 await page.getByRole('button',{name:'Limpiar filtros',exact:true}).click();
 fail=true;await button.click();await page.getByRole('alert').filter({hasText:'No se pudo preparar'}).waitFor();assert.equal(downloads,3);
 fail=false;await download(2,'reintento');
 assert.equal(exportCalls,5);assert.equal(downloads,4);assert.deepEqual(errors,[]);
 assert.deepEqual((await db.query('select * from enex_assignments')).rows,before);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await button.scrollIntoViewIfNeeded();await page.screenshot({path:`test-results/enex-export/${width}.png`});
 console.log(`PASS ${width}px: real component -> read-only SQL -> Excel, filters, error/retry, no assignments changed`);
 await page.close();await db.close();
}}finally{await browser.close();}
