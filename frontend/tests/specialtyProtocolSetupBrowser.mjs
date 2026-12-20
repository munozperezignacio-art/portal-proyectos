import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({server:{host:'127.0.0.1',port:0}});
await server.listen();
const browser=await chromium.launch({headless:true});
try {for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:1100}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**/*',r=>r.abort());
 const html=await server.transformIndexHtml('/', '<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>');
 await page.route(server.resolvedUrls.local[0],r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(server.resolvedUrls.local[0]);
 await page.evaluate(async()=>{
  await import('/src/index.css');
  const React=await import('/node_modules/.vite/deps/react.js'),DOM=await import('/node_modules/.vite/deps/react-dom_client.js');
  const Component=(await import('/src/components/SpecialtyProtocols.jsx')).default;
  const Pile=(await import('/src/components/SpecialtyPileTopography.jsx')).default;
  document.getElementById('root').style.display='none';
  const mount=document.createElement('div');document.body.append(mount);
  window.calls=[];
  const sessions=[{id:'b',fecha:'2026-11-24',estado:'cerrada',datos:{pilas:[{element_id:'p',terminada:true}]}},{id:'a',fecha:'2026-11-16',estado:'cerrada',datos:{pilas:[]}}];
  (DOM.default||DOM).createRoot(mount).render((React.default||React).createElement(Component,{
   state:{protocol_create:true,protocol_edit:true,protocols:[{id:'old',sesion_id:'a',tipo:'ejecucion',fecha:'2026-11-16',correlativo:'1',estado:'borrador',revision:3,snapshot:{pilas:[],fijos:{finos:'< 2%'}}}],fronts:['Frente Principal']},
   cfg:{partida_id:1,datos_fijos:{}},sessions,elements:[{id:'p',sesion_id:'b',numero:13,etapa:'General'}],
   call:async(action,data)=>window.calls.push({action,data}),refresh:async()=>{},work:{nombre:'Prueba'},user:{empresa:'TEST'},renderTopo:(e,o={})=>(React.default||React).createElement(Pile,{key:e.id+(o.focus||''),startOpen:o.startOpen,focus:o.focus,mode:'controls',element:{...e,topografia:{referencia:'Referencia antigua',cota_diseno:'98.5'}},onSave:async data=>window.calls.push({action:'topography',data})})
  }));
 });
 await page.getByText('Antecedentes del proyecto',{exact:true}).click();
 await page.getByLabel('Estructura',{exact:true}).selectOption('Frente Principal');
 await page.getByText('Información del árido · valores editables',{exact:true}).click();
 assert.equal(await page.getByLabel('Finos (%)',{exact:true}).inputValue(),'< 5%');
 await page.getByLabel('Finos (%)',{exact:true}).fill('< 4%');
 await page.getByText('Información de topografía',{exact:true}).click();
 await page.getByLabel('Plataforma: cota de proyecto / control (m)',{exact:true}).fill('99.48');
 // Reference points are added one at a time; the printed format keeps its four rows.
 assert.equal(await page.getByLabel(/^Referencia \d$/).count(),1);
 await page.getByLabel('Referencia 1',{exact:true}).fill('PR-1');
 await page.getByRole('button',{name:'Agregar referencia',exact:true}).click();
 await page.getByLabel('Referencia 2',{exact:true}).fill('PR-2');
 await page.getByRole('button',{name:'Agregar referencia',exact:true}).click();
 await page.getByRole('button',{name:'Quitar referencia 3',exact:true}).click();
 assert.equal(await page.getByLabel(/^Referencia \d$/).count(),2);
 const topographyBox=await page.locator('.protocol-topography').boundingBox();
 const saveBox=await page.getByRole('button',{name:'Guardar configuración',exact:true}).boundingBox();
 assert.ok(saveBox.y>=topographyBox.y+topographyBox.height,'Save must follow all three settings blocks');
 await page.getByRole('button',{name:'Guardar configuración',exact:true}).click();
 assert.equal((await page.evaluate(()=>window.calls))[0].data.datos_fijos.plataforma_proyecto,'99.48');
 assert.deepEqual((await page.evaluate(()=>window.calls))[0].data.datos_fijos.puntos_referencia.map(p=>p.referencia),['PR-1','PR-2']);
 // The day without a protocol offers «Crear» on its own row; the side panel opens with that day and its piles.
 await page.getByRole('button',{name:'Crear protocolo de ejecución · 24-11-2026'}).click();
 assert.equal(await page.getByLabel('Jornada del protocolo').inputValue(),'b');
 assert.equal(await page.getByLabel('Correlativo automático',{exact:false}).inputValue(),'2');
 await page.getByRole('checkbox').check();
 // No pile editor is listed: controls and comments open from the small actions of a pile's row.
 assert.equal(await page.locator('.protocol-pile').count(),0);
 await page.getByRole('button',{name:/^Agregar comentario · Pila/}).first().click();
 assert.equal(await page.locator('.protocol-pile').count(),1);
 assert.equal(await page.getByLabel('Cota inicial (m)',{exact:true}).count(),0);
 assert.equal(await page.getByLabel('referencia',{exact:true}).count(),0);
 // Each action edits only its own data, with its own save.
 assert.equal(await page.getByLabel('Tipo de ensayo',{exact:true}).count(),0);
 await page.getByLabel('Comentarios de esta pila',{exact:true}).fill('Control de pila 13');
 await page.getByRole('button',{name:'Guardar comentario',exact:true}).click();
 assert.equal((await page.evaluate(()=>window.calls)).find(c=>c.action==='topography').data.observaciones,'Control de pila 13');
 await page.getByRole('button',{name:/^Agregar BST \/ CST · Pila/}).first().click();
 assert.equal(await page.getByLabel('Comentarios de esta pila',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Guardar BST / CST',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Selecciona BST o CST'}).waitFor();
 await page.getByLabel('Tipo de ensayo',{exact:true}).selectOption('BST');
 await page.getByLabel('Deformación (cm)',{exact:true}).fill('0,2');
 await page.getByLabel('Profundidad de control (m)',{exact:true}).fill('1.5');
 await page.getByRole('button',{name:'Guardar BST / CST',exact:true}).click();
 const pileCall=(await page.evaluate(()=>window.calls)).filter(c=>c.action==='topography').at(-1);
 assert.equal(pileCall.data.tipo_control,'BST');
 assert.equal(pileCall.data.deformacion,'0.2');
 assert.equal(pileCall.data.referencia,'Referencia antigua');
 assert.equal(pileCall.data.cota_diseno,'98.5');
 await page.locator('.protocol-pile').screenshot({path:`C:/Users/ignac/AppData/Local/Temp/pile-control-${width}.png`});
 await page.getByRole('button',{name:'Crear protocolo',exact:true}).click();
 const calls=(await page.evaluate(()=>window.calls)).filter(c=>c.action==='protocol');
 assert.equal(calls[0].data.correlativo,'2');
 assert.equal(calls[0].data.fijos.finos,'< 4%');
 assert.equal(calls[0].data.fijos.estructura,'Frente Principal');
 assert.deepEqual(calls[0].data.element_ids,['p']);
 await page.getByRole('dialog',{name:'Crear protocolo'}).waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Editar borrador · Ejecución N° 1'}).click();
 assert.equal(await page.getByLabel('Finos (%)',{exact:true}).inputValue(),'< 2%');
 assert.equal(await page.getByLabel('Correlativo automático',{exact:false}).inputValue(),'1');
 assert.equal(await page.getByLabel('Jornada del protocolo').isDisabled(),true);
 assert.equal((await page.evaluate(()=>window.calls)).length,4,'Opening an existing draft must not write data');
 await page.locator('.specialty-protocols').first().screenshot({path:`C:/Users/ignac/AppData/Local/Temp/protocol-setup-${width}.png`});
 assert.deepEqual(errors,[]);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Cerrar panel'}).click();
 console.log(width+': protocol form and payload PASS');
 await page.evaluate(async()=>{
  const React=await import('/node_modules/.vite/deps/react.js'),DOM=await import('/node_modules/.vite/deps/react-dom_client.js');
  const Pile=(await import('/src/components/SpecialtyPileTopography.jsx')).default;
  const mount=document.createElement('div');mount.id='topography-test';document.body.append(mount);
  (DOM.default||DOM).createRoot(mount).render((React.default||React).createElement(Pile,{element:{numero:99,etapa:'Prueba',topografia:{tipo_control:'BST',deformacion:'',profundidad_control:'',observaciones:'Conservar comentario'}},onSave:async data=>window.topographySaved=data}));
 });
 const topography=page.locator('#topography-test');
 await topography.locator('summary').click();
 assert.equal(await topography.getByLabel('Tipo de ensayo',{exact:true}).count(),0);
 assert.equal(await topography.getByRole('button',{name:'Agregar BST / CST'}).count(),0);
 await topography.getByLabel('Cota inicial (m)',{exact:true}).fill('99.48');
 await topography.getByRole('button',{name:'Guardar topografía',exact:true}).click();
 const saved=await page.evaluate(()=>window.topographySaved);
 assert.equal(saved.cota_inicial,'99.48');
 assert.equal(saved.tipo_control,'BST');
 assert.equal(saved.profundidad_control,'');
 assert.equal(saved.observaciones,'Conservar comentario');
 console.log(width+': independent topography save preserves incomplete BST PASS');
 await page.close();
}}finally{await browser.close();await server.close();}
