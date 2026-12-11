import {test,expect} from '@playwright/test';
import {securityDatabase,asUser} from '../scripts/security-db.mjs';

let db;
test.beforeEach(async({page})=>{
 db=await securityDatabase();
 await db.exec(`update usuarios set permisos='{"admin.permisos.configurar":true,"admin.permisos.enviar":true}';
 insert into informes_programaciones(id,empresa,nombre,plantilla_codigo,frecuencia,usar_ia,obras,alcance_tipo)
 values('20000000-0000-0000-0000-000000000001','TEST A','Informe de prueba','semanal_obra','Semanal',false,'["Obra A"]','Seleccionadas');`);
 await page.route('**/__security-db',async route=>{
  const {table,operation,filters,payload,single}=route.request().postDataJSON();
  // Domain read fixtures: these policies are outside this focused SQL snapshot.
  // Approval/review writes below always execute as the authenticated role.
  if(['subcontrato_estados_pago','subcontrato_ep_documentos','subcontrato_ep_requisitos'].includes(table)&&operation==='select'){
   await route.fulfill({json:{data:(await db.query(`select * from ${table}`)).rows,error:null}});return;
  }
  if(!['usuarios','roles','informes_programaciones','informes_ejecuciones'].includes(table)){
   await route.fulfill({json:{data:table==='config_empresa'?{empresa:'TEST A',modulos_activos:'obras,admin'}:[],error:null}});return;
  }
  const values=[];
  const bind=value=>{values.push(value && typeof value==='object'?JSON.stringify(value):value);return '$'+values.length;};
  const ident=value=>{if(!/^[a-z_]+$/.test(value))throw Error('Invalid identifier');return '"'+value+'"';};
  let sql;
  if(operation==='insert')sql=`insert into ${ident(table)} (${Object.keys(payload).map(ident).join(',')}) values (${Object.values(payload).map(bind).join(',')}) returning *`;
  else {
   sql=operation==='update'?`update ${ident(table)} set ${Object.entries(payload).map(([k,v])=>`${ident(k)}=${bind(v)}`).join(',')}`:operation==='delete'?`delete from ${ident(table)}`:`select * from ${ident(table)}`;
   if(filters.length)sql+=' where '+filters.map(([k,v])=>`${ident(k)}=${bind(v)}`).join(' and ');
   if(operation!=='select')sql+=' returning *';
  }
  try{const result=await asUser(db,sql,values);await route.fulfill({json:{data:single?result.rows[0]||null:result.rows,error:null}});}
  catch(error){await route.fulfill({json:{data:null,error:{message:error.message,code:error.code}}});}
 });
 await page.route('**/__security-rpc',async route=>{
  const {name,payload:p}=route.request().postDataJSON();
  const queries={aprobar_ep_subcontrato_y_cargar_costo:['select aprobar_ep_subcontrato_y_cargar_costo($1,$2) value',[p.p_estado_pago_id,p.p_aprobado_por]],revisar_documento_ep_subcontrato:['select revisar_documento_ep_subcontrato($1,$2,$3) value',[p.p_documento_id,p.p_estado,p.p_observacion]]};
  if(!queries[name]){await route.fulfill({json:{data:null,error:null}});return;}
  try{const [sql,params]=queries[name];const r=await asUser(db,sql,params);await route.fulfill({json:{data:r.rows[0].value,error:null}});}
  catch(error){await route.fulfill({json:{data:null,error:{message:error.message,code:error.code}}});}
 });
 await page.route('https://**',route=>route.abort());
});
test.afterEach(async()=>{await db?.close();});

test('authorized report generation persists real SQL row and shows isolated preview',async({page})=>{
 await page.goto('/e2e/fixtures/security-reports.html');
 await expect(page.getByRole('button',{name:'Generar para revisión'})).toBeEnabled();
 await page.getByRole('button',{name:'Generar para revisión'}).click();
 await expect(page.getByRole('button',{name:'Aprobar y enviar'})).toBeVisible();
 await expect(page.frameLocator('iframe[title="Vista previa del informe"]').locator('body')).toContainText('TEST A');
 const row=(await db.query('select estado,contenido_html from informes_ejecuciones')).rows[0];
 expect(row.estado).toBe('Pendiente de aprobación');expect(row.contenido_html).toContain('TEST A');
 await page.screenshot({path:test.info().outputPath('report-preview.png'),fullPage:true});
});

test('explicitly denied writer keeps read access and cannot generate or configure',async({page})=>{
 await db.exec(`update usuarios set permisos='{"admin.permisos.configurar":false}';`);
 await page.goto('/e2e/fixtures/security-reports.html');
 await expect(page.getByRole('button',{name:'Vista previa',exact:true})).toBeEnabled();
 await expect(page.getByRole('button',{name:'Programar informe'})).toBeDisabled();
 await expect(page.getByRole('button',{name:'Generar para revisión'})).toBeDisabled();
 await page.getByRole('button',{name:'Vista previa',exact:true}).click();
 await expect(page.frameLocator('iframe[title="Vista previa del informe"]').locator('body')).toContainText('TEST A');
 expect((await db.query('select count(*)::int n from informes_ejecuciones')).rows[0].n).toBe(0);
});

test('stored malicious HTML cannot execute, navigate or access session; table and chart survive',async({page})=>{
 const malicious=`<style>body{font-family:Arial}td{color:rgb(1,2,3)}</style><table><tr><td>Informe seguro</td></tr></table><svg viewBox="0 0 100 50"><rect width="80" height="20" fill="blue"/></svg><img src=x onerror="parent.__xss=1"><script>parent.__xss=2</script><iframe srcdoc="<script>parent.__xss=3</script>"></iframe><a href="javascript:parent.__xss=4">Enlace</a><base href="https://evil.invalid"><meta http-equiv="refresh" content="0;url=https://evil.invalid">`;
 await db.query("insert into informes_ejecuciones(empresa,plantilla_codigo,nombre,contenido_html) values('TEST A','semanal_obra','Hostil',$1)",[malicious]);
 await page.goto('/e2e/fixtures/security-reports.html');
 await page.getByRole('button',{name:'Ver',exact:true}).click();
 const frame=page.frameLocator('iframe[title="Vista previa del informe"]');
 await expect(frame.locator('td')).toHaveText('Informe seguro');
 await expect(frame.locator('svg rect')).toHaveCount(1);
 await expect(frame.locator('script,iframe,base,meta[http-equiv="refresh"]')).toHaveCount(0);
 expect(await page.evaluate(()=>window.__xss)).toBeUndefined();
 expect(await frame.locator('a').getAttribute('href')).toBeNull();
 await expect(page.locator('iframe[title="Vista previa del informe"]')).toHaveAttribute('sandbox','');
});

test('print path renders safe document and invokes print without popup or injected title',async({page})=>{
 await page.goto('/e2e/fixtures/security-reports.html');
 await page.waitForFunction(()=>window.printSafeReport);
 await page.evaluate(()=>{
  const original=document.body.appendChild.bind(document.body);
  document.body.appendChild=node=>{const r=original(node);if(node.title==='Impresión del informe')node.contentWindow.print=()=>{window.printRequested=true;};return r;};
  window.printSafeReport('<table><tr><td>Documento imprimible</td></tr></table><script>parent.__xss=1</script>','<img src=x onerror=alert(1)>');
 });
 await expect.poll(()=>page.evaluate(()=>window.printRequested)).toBe(true);
 await expect(page.frameLocator('iframe[title="Impresión del informe"]').locator('td')).toHaveText('Documento imprimible');
 const inspection=await page.evaluate(()=>{const f=document.querySelector('iframe[title="Impresión del informe"]');return {title:f.contentDocument.title,scripts:f.contentDocument.scripts.length,xss:window.__xss};});
 expect(inspection.title).toBe('<img src=x onerror=alert(1)>');expect(inspection.scripts).toBe(0);expect(inspection.xss).toBeUndefined();
});

test('subcontract UI approves the document and payment through authenticated SQL RPCs',async({page})=>{
 await page.goto('/e2e/fixtures/security-reports.html?subcontracts');
 await page.getByRole('button',{name:'Estados de pago',exact:true}).click();
 await page.getByRole('button',{name:'0 de 1 obligatorios'}).click();
 await page.getByRole('button',{name:'Aprobar',exact:true}).click();
 await expect(page.getByText('Versión 1 · Aprobado')).toBeVisible();
 // Close the dossier using its header button (the only button in that header).
 await page.getByRole('heading',{name:'Estado de Pago N° 1 · Proveedor prueba'}).locator('..').locator('..').getByRole('button').click();
 await page.getByRole('button',{name:'Aprobar y cargar costo'}).click();
 await expect(page.getByText('Estado de pago aprobado y cargado una sola vez como costo real.')).toBeVisible();
 const ep=(await db.query('select aprobado_por,estado from subcontrato_estados_pago where id=1')).rows[0];
 expect(ep.estado).toBe('Aprobado');expect(ep.aprobado_por).toBe('Actor real');
 expect((await db.query('select count(*)::int n from costos_reales_obra where origen_id=1')).rows[0].n).toBe(1);
});
