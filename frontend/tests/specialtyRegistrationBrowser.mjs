import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();const browser=await chromium.launch();
try{for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const types=[],writes=[];
 await page.route('https://**/*',route=>{const url=route.request().url(),p=route.request().postDataJSON();
  if(url.includes('/rpc/specialty_registration_api')){if(p.p_action==='type'){writes.push(p.p_data);types.push({...p.p_data,id:'new',part_ids:[2],especialidad:'Hormigón',formulario:'Control hormigón',allowed:true,token:'test-token'});return route.fulfill({json:{id:'new'}});}return route.fulfill({json:{can_configure:true,types,forms:[{id:7,titulo:'Control hormigón'}]}});}
  if(url.includes('/rpc/specialty_api'))return route.fulfill({json:{settings:[],elements:[],sessions:[],can_execute:true,can_topography:true}});
  if(url.includes('/functions/v1/formulario-publico'))return route.fulfill({json:{form:{id:7,titulo:'Control hormigón',campos:[]},centros:[{id:1,obra_id:1,obra_nombre:'Prueba'}],initialMetadata:{obra_id:1,centro_gestion_id:1,proyecto_nombre:'Prueba'},catalogos:{}}});
  return route.abort();
 });
 const html=await server.transformIndexHtml('/','<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>');await page.route(server.resolvedUrls.local[0],r=>r.fulfill({contentType:'text/html',body:html}));await page.goto(server.resolvedUrls.local[0]);
 await page.evaluate(async()=>{await import('/src/index.css');const R=await import('/node_modules/.vite/deps/react.js'),D=await import('/node_modules/.vite/deps/react-dom_client.js');window.React=R.default||R;window.mount=(D.default||D).createRoot(document.getElementById('root'));const Settings=(await import('/src/components/SpecialtyRegistrationSettings.jsx')).default;window.mount.render(window.React.createElement(Settings,{workId:1,specialtyId:'concrete'}));});
 await page.getByRole('button',{name:'Agregar tipo de registro',exact:true}).click();await page.getByLabel('Nombre del registro',{exact:true}).fill('Recepción de hormigón');await page.getByLabel('Formulario',{exact:true}).selectOption('7');await page.getByLabel('Permiso necesario del rol').selectOption('obras.calidad.crear');await page.getByRole('button',{name:'Guardar tipo de registro'}).click();await page.getByText('Recepción de hormigón',{exact:true}).waitFor();assert.equal(await page.getByRole('dialog').count(),0);assert.equal(writes[0].permiso,'obras.calidad.crear');
 await page.evaluate(async()=>{const Selector=(await import('/src/components/SpecialtyAdvanceSelector.jsx')).default;window.mount.render(window.React.createElement(Selector,{work:{id:1},user:{id:1,empresa:'TEST'},parts:[{id:2,partida:'Hormigón',unidad:'M3'},{id:3,partida:'Sin especialidad'}],active:true}));});
 // The only configured part and its only record type open directly.
 await page.getByRole('group',{name:'Tipo de registro'}).getByRole('button',{name:'Recepción de hormigón',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:/Ejecución|Topografía/}).count(),0);assert.equal(await page.getByText('Sin especialidad',{exact:true}).count(),0);
 await page.getByText('Control hormigón',{exact:true}).waitFor();
 await page.screenshot({path:`C:/Users/ignac/AppData/Local/Temp/specialty-registration-${width}.png`,fullPage:true});assert.deepEqual(errors,[]);await page.close();console.log(`PASS ${width}: create configured type with platform dialog, select part, only its type, open linked form`);
}}finally{await browser.close();await server.close();}
