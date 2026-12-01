import {test,expect} from '@playwright/test';
test('topography recovers historical draft date without replacing it with today',async({page})=>{
 await page.goto('/');
 await page.evaluate(async()=>{
  localStorage.setItem('date-test-draft',JSON.stringify({date:'2026-11-24',rows:[]}));
  const React=(await import('/node_modules/.vite/deps/react.js')).default;
  const dom=await import('/node_modules/.vite/deps/react-dom_client.js');const {createRoot}=dom.default||dom;
  const {default:Entry}=await import('/src/components/SpecialtyTopographyEntry.jsx');
  const host=document.createElement('div');document.body.replaceChildren(host);
  createRoot(host).render(React.createElement(Entry,{elements:[],scope:'date-test-draft',allowed:true,call:async()=>{},refresh:async()=>{}}));
 });
 await expect(page.locator('input[type=date]')).toHaveValue('2026-11-24');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('date-test-draft')).date)).toBe('2026-11-24');
});
test('QR report and checklist start empty and require a date before continuing',async({page})=>{
 await page.goto('/e2e/fixtures/equipment-qr-layout.html');
 await page.getByLabel('Tu RUT').fill('12345678-5');
 await page.getByRole('button',{name:'Continuar',exact:true}).click();
 await page.getByRole('button',{name:'Realizar reporte',exact:true}).click();
 await expect(page.locator('input[type=date]')).toHaveValue('');
 await expect(page.getByText('Selecciona primero la fecha del registro.')).toBeVisible();
 await expect(page.getByRole('button',{name:'Enviar reporte'})).toBeDisabled();
 await page.getByRole('button',{name:'Volver al equipo'}).click();
 await page.getByRole('button',{name:'Realizar checklist',exact:true}).click();
 await expect(page.locator('input[type=date]')).toHaveValue('');
 await expect(page.getByRole('button',{name:'Continuar al checklist'})).toBeDisabled();
 await page.locator('input[type=date]').fill('2026-11-24');
 await expect(page.getByRole('button',{name:'Continuar al checklist'})).toBeEnabled();
});
test('form date starts empty, blocks submission and sends selected historical date',async({page})=>{
 const sent=[];
 await page.route('**/functions/v1/formulario-publico',async route=>{
  const b=route.request().postDataJSON();
  if(b.action==='enviar'){sent.push(b);return route.fulfill({json:{id:1}});}
  return route.fulfill({json:{form:{id:1,titulo:'Fecha explícita',empresa:'QA',campos:[{id:'fecha',type:'date',label:'Fecha del reporte',required:true}]},centros:[],catalogos:{}}});
 });
 await page.goto('/?prevencion_form=date-test');
 await page.getByPlaceholder('Nombre del responsable').fill('Prueba');
 const date=page.locator('input[type=date]');
 await expect(date).toHaveValue('');
 await page.getByRole('button',{name:'Enviar',exact:true}).click();
 expect(sent).toHaveLength(0);
 await date.fill('2026-11-24');
 await page.getByRole('button',{name:'Enviar',exact:true}).click();
 await expect(page.getByText('¡Inspección Enviada con Éxito!')).toBeVisible();
 expect(sent[0].respuestas.fecha).toBe('2026-11-24');
});
