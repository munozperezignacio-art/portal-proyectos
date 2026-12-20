import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
const db=new PGlite();
await db.exec(`create schema private;create schema auth;create role anon;create role authenticated;
 create function auth.uid() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
 create table obras(id integer primary key,empresa text,nombre text);
 create table usuarios(auth_user_id uuid,empresa text,nombre text,usuario text);
 create table partidas_obra(id integer primary key,obra_id integer,empresa text,partida text,es_titulo boolean);
 create function private.rrhh_partidas_permiso(text,integer,text) returns boolean language sql as $$select $2=1$$;
 create function private.obraxis_permission(text,text) returns boolean language sql as $$select true$$;
 insert into obras values(1,'TEST','Obra de prueba');
 insert into partidas_obra values(1,1,'TEST','Pilas existentes',false),(2,1,'TEST','Hormigón losa',false),(3,1,'TEST','Excavación',false);
 insert into usuarios values('00000000-0000-4000-8000-000000000001','TEST','Tester','t');`);
await db.exec(await readFile(new URL('../../supabase/schema/quality-specialties.sql',import.meta.url),'utf8'));
await db.exec(`create table private.specialty_protocols(id uuid,obra_id integer,estado text,revision integer,snapshot jsonb,fecha date);
 create table private.specialty_audit(obra_id integer,actor uuid,accion text,referencia text);
 create function private.specialty_api(integer,text,jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;`);
await db.exec(await readFile(new URL('../../supabase/schema/protocol-review-flow.sql',import.meta.url),'utf8'));
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await chromium.launch({headless:true});
try{for(const width of [1440,390]){
 await db.exec('begin');
 let pileSettings=[];const nativeWrites=[];
 const savedElements=[{id:'a',partida_id:1,numero:'1',norte:5923799.64,este:678626.48,etapa:'General',frente:'TORRE A'},{id:'b',partida_id:1,numero:'2',norte:0,este:678625.38,etapa:'Segunda',frente:'TORRE B'},{id:'other',partida_id:999,numero:'999',norte:1,este:2,etapa:'Otra',frente:'Otro'}];
 const page=await browser.newPage({viewport:{width,height:1100}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 page.on('console',m=>{if(m.type()==='error'&&/same key|unique.*key/i.test(m.text()))errors.push(m.text());});
 await page.route('https://**/*',async route=>{
  if(route.request().url().includes('/rpc/protocol_review_api')){
   const p=route.request().postDataJSON();try{const r=await db.query('select public.protocol_review_api($1,$2,$3,$4) r',[p.p_work,p.p_kind,p.p_id,p.p_revision]);await route.fulfill({json:r.rows[0].r});}catch(e){await route.fulfill({status:400,json:{message:e.message}});}
  }else if(route.request().url().includes('/rpc/quality_specialties_api')){
   const p=route.request().postDataJSON();
   try{const r=await db.query('select public.quality_specialties_api($1,$2,$3) r',[p.p_work,p.p_action,JSON.stringify(p.p_data)]);await route.fulfill({json:r.rows[0].r});}
   catch(e){await route.fulfill({status:400,json:{message:e.message}});}
  }else if(route.request().url().includes('/rpc/specialty_api')){
   const p=route.request().postDataJSON();
   if(p.p_action==='configure'){nativeWrites.push(p.p_data);pileSettings=[{partida_id:p.p_data.partida_id,activa_desde:p.p_data.activa_desde,revision:1,datos_fijos:{}}];await route.fulfill({json:{ok:true}});}
   else {assert.equal(p.p_action,'state','No unexpected writes to existing piles');await route.fulfill({json:{actor:'test',settings:pileSettings,elements:savedElements,sessions:[],protocols:[],users:[],can_configure:true,can_import:true}});}
  }else if(route.request().url().includes('/rpc/work_fronts_api'))await route.fulfill({json:{fronts:['Frente Principal'],can_edit:true}});
  else await route.abort();
 });
 const html=await server.transformIndexHtml('/','<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>');
 await page.route(server.resolvedUrls.local[0],r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(server.resolvedUrls.local[0]);
 await page.evaluate(async()=>{
  await import('/src/index.css');const React=await import('/node_modules/.vite/deps/react.js'),DOM=await import('/node_modules/.vite/deps/react-dom_client.js');
  const Component=(await import('/src/components/QualitySpecialties.jsx')).default;
  document.getElementById('root').style.display='none';const mount=document.createElement('div');document.body.append(mount);
  (DOM.default||DOM).createRoot(mount).render((React.default||React).createElement(Component,{work:{id:1,nombre:'Obra de prueba'},user:{empresa:'TEST'},parts:[{id:1,partida:'Pilas existentes',unidad:'UND'},{id:2,partida:'Hormigón losa',unidad:'m³'},{id:3,partida:'Excavación',unidad:'m³'}]}));
 });
 await page.getByText('Esta obra no tiene especialidades configuradas.').waitFor();
 assert.equal(await page.getByRole('button',{name:'Topografía pendiente',exact:true}).count(),0);
 assert.equal(await page.getByLabel('Especialidad',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Configurar especialidad',exact:true}).click();
 assert.equal(await page.getByLabel('Nombre de la especialidad',{exact:true}).count(),0);
 assert.equal(await page.locator('select').filter({has:page.locator('option[value="1"]')}).locator('option').count(),1,'Only compatible unit part appears for native setup');
 await page.getByRole('button',{name:'Guardar configuración de especialidad',exact:true}).click();
 await page.getByRole('button',{name:'Configurar',exact:true}).waitFor();
 assert.equal(nativeWrites.length,1);
 assert.equal(nativeWrites[0].partida_id,1);
 await page.getByText(/Partida: Pilas existentes/).waitFor();
 assert.equal(await page.getByRole('button',{name:'Guardar configuración',exact:true}).count(),0,'Setup hidden from protocol creation');
 await page.getByRole('button',{name:'Topografía',exact:true}).click();
 await page.getByRole('heading',{name:'Pilas sin ejecutar',exact:true}).waitFor();
 assert.equal(await page.getByRole('group',{name:'Plano de pilas de topografía'}).getByRole('button').count(),2,'The plan draws every pile');
 await page.getByRole('button',{name:'Conciliaciones',exact:true}).click();
 await page.getByText('No hay avances por cantidad pendientes en esta partida.').waitFor();
 await page.getByRole('button',{name:'Jornadas y protocolos',exact:true}).click();
 await page.getByText(/Todavía no hay jornadas cerradas en esta partida/).waitFor();
 assert.equal(await page.getByLabel('Jornada del protocolo').count(),0,'The create form stays in its side panel');
 await page.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/quality-workflow-${width}.png`,fullPage:true});
 await page.getByRole('button',{name:'Configurar',exact:true}).click();
 // Configurar opens on Registro; the pile catalogue is its own section and stays selected between visits.
 await page.getByRole('button',{name:'Pilas y coordenadas',exact:true}).click();
 const saved=page.getByRole('region',{name:'Coordenadas guardadas',exact:true});
 for(let cycle=0;cycle<10;cycle++){
  assert.equal(await saved.count(),1,`Exactly one coordinates panel, cycle ${cycle}`);
  await page.getByRole('button',{name:'Topografía',exact:true}).click();
  assert.equal(await saved.count(),0,'Coordinates unmount outside Configurar');
  await page.getByRole('button',{name:'Configurar',exact:true}).click();
 }
 assert.equal(await saved.count(),1,'No accumulated panels after ten tab changes');
 await saved.getByText('Mostrando 2 de 2 pilas guardadas.').waitFor();
 assert.equal(await saved.locator('tbody tr').count(),2);
 await saved.getByLabel('Filtrar por estructura').selectOption('TORRE A');
 assert.equal(await saved.locator('tbody tr').count(),1);
 await saved.getByLabel('Buscar pila').fill('99999');
 await saved.getByText('No hay pilas que coincidan con los filtros.').waitFor();
 await saved.getByRole('button',{name:'Limpiar filtros'}).click();
 await saved.getByLabel('Buscar pila').fill('2');
 assert.equal(await saved.locator('tbody tr').count(),1);
 assert.equal(await saved.locator('tbody tr td').nth(1).textContent(),'0');
 await saved.getByRole('button',{name:'Limpiar filtros'}).click();
 assert.equal(nativeWrites.length,1,'Browsing coordinates never writes data');
 await page.getByRole('button',{name:'Registro',exact:true}).click();
 for(let cycle=0;cycle<3;cycle++){
  const save=page.getByRole('button',{name:'Guardar configuración de especialidad',exact:true});
  await save.click();
  await page.waitForFunction(()=>!Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Guardar configuración de especialidad')?.disabled);
  assert.equal(nativeWrites.length,cycle+2);
 }
 await page.getByRole('button',{name:'Pilas y coordenadas',exact:true}).click();
 assert.equal(await saved.count(),1,'Refreshing after save keeps exactly one coordinates panel');
 await saved.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/saved-coordinates-${width}.png`});
 await page.getByRole('button',{name:'Volver a las especialidades de la obra'}).click();
 await page.getByRole('heading',{name:'Especialidades de la obra',exact:true}).waitFor();
 await page.getByRole('button',{name:'Abrir especialidad Pilas de grava'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Agregar especialidad',exact:true}).count(),1,'Add belongs to the work specialty list');
 await page.getByRole('button',{name:'Agregar especialidad',exact:true}).click();
 const assignment=page.getByRole('dialog',{name:'Asignar especialidades a la obra'});
 await assignment.waitFor();
 const modalClasses=await assignment.getAttribute('class');
 for(const token of ['max-w-2xl','max-h-[94dvh]','rounded-2xl','p-5','sm:p-6','shadow-2xl','backdrop:bg-slate-950/50'])assert.ok(modalClasses.includes(token),`Match Ficha del proyecto: ${token}`);
 assert.equal(await assignment.getByRole('button',{name:'Cerrar asignación de especialidades'}).textContent(),'✕');
 assert.ok(await assignment.evaluate(el=>el.scrollWidth<=el.clientWidth),'Modal has no horizontal overflow');
 assert.equal(await assignment.locator('input[type=file]').count(),0,'Assignment dialog must not contain coordinate import');
 await page.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/specialty-assignment-${width}.png`,fullPage:true});
 await page.keyboard.press('Escape');
 await assignment.waitFor({state:'hidden'});
 await page.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/specialty-header-${width}.png`,fullPage:true});
 await page.getByRole('button',{name:'Agregar especialidad',exact:true}).click();
 await page.getByRole('group',{name:'Especialidad a configurar'}).getByRole('button',{name:'Crear una especialidad nueva'}).click();
 await page.getByLabel('Nombre de la especialidad',{exact:true}).fill(`Hormigón ${width}`);
 await page.getByRole('checkbox',{name:'Hormigón losa · m³'}).check();
 await page.getByRole('button',{name:'Guardar especialidad y partidas'}).click();
 await page.getByRole('button',{name:'Configurar',exact:true}).click();
 await page.getByRole('button',{name:'Agregar tipo de protocolo'}).click();
 await page.getByLabel('Nombre del tipo de protocolo').fill('Recepción de hormigón');
 await page.getByLabel('Controles del protocolo (uno por línea)').fill('Dimensiones\nTerminación');
 await page.getByRole('button',{name:'Guardar formato',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Formato guardado'}).waitFor();
 await page.getByRole('button',{name:'Protocolos',exact:true}).click();
 await page.getByLabel('Partida',{exact:true}).selectOption('2');
 assert.equal(await page.getByLabel('Partida',{exact:true}).locator('option').count(),2,'Only linked part is selectable');
 await page.getByRole('button',{name:'Crear protocolo',exact:true}).click();
 await page.getByRole('group',{name:'Resultado · Dimensiones',exact:true}).getByRole('button',{name:'Conforme',exact:true}).click();
 await page.getByRole('group',{name:'Resultado · Terminación',exact:true}).getByRole('button',{name:'No aplica',exact:true}).click();
 await page.getByRole('button',{name:'Guardar borrador',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Protocolo #1 guardado'}).waitFor();
 await page.getByRole('button',{name:'Configurar',exact:true}).click();
 await page.getByRole('button',{name:'Editar formato',exact:true}).click();
 await page.getByLabel('Controles del protocolo (uno por línea)').fill('Control nuevo');
 await page.getByRole('button',{name:'Guardar formato',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Formato guardado'}).waitFor();
 await page.getByRole('button',{name:'Protocolos',exact:true}).click();
 await page.getByRole('button',{name:'Ver / editar protocolo'}).click();
 assert.equal(await page.getByRole('group',{name:'Resultado · Dimensiones',exact:true}).getByRole('button',{name:'Conforme',exact:true}).getAttribute('aria-pressed'),'true','Saved protocol retains original controls');
 await page.getByRole('button',{name:'Cerrar protocolo',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Aprobar protocolo',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Marcar como revisado',exact:true}).click();
 await page.getByText(/Revisado por Tester/).waitFor();
 await page.getByRole('button',{name:'Aprobar protocolo',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Protocolo #1 aprobado'}).waitFor();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Descargar PDF'}).click();
 await (await download).saveAs(`C:/Users/ignac/AppData/Local/Temp/quality-specialty-${width}.pdf`);
 await page.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/quality-specialty-${width}.png`,fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'No mobile overflow');
 await page.getByRole('button',{name:'Volver a las especialidades de la obra'}).click();
 await page.getByRole('button',{name:'Abrir especialidad Pilas de grava'}).click();
 await page.getByRole('button',{name:'Configurar',exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log(`PASS ${width}: create specialty/link part/configure format/create/edit/approve/PDF/return to piles`);
 await page.close();
 await db.exec('rollback');
 }}finally{await browser.close();await server.close();await db.close();}
