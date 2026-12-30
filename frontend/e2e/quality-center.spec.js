import {test,expect} from '@playwright/test';
// Calidad global es el centro de calidad: estado de todas las obras, especialidades y configuración obra por obra.
// Dentro de una obra, Calidad solo opera: no ofrece configurar.
async function open(page,search=''){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',route=>route.abort());
 await page.goto('/e2e/fixtures/quality-center.html'+search);
 return errors;
}
test('el centro resume todas las obras y ordena primero las que tienen NC vencidas',async({page})=>{
 const errors=await open(page);
 await expect(page.getByRole('heading',{name:'Calidad Global',exact:true})).toBeVisible();
 const state=page.getByRole('region',{name:'Estado de calidad por obra'});
 const rows=state.locator('tbody tr');
 await expect(rows).toHaveCount(3);
 // Asturias: 1 NC abierta y vencida. MTV: 1 PAC, 1 RDI pendiente, 1 NC abierta (la cerrada no cuenta).
 await expect(rows.nth(0)).toContainText('Edificio Asturias');
 await expect(rows.nth(0).locator('td').nth(4)).toHaveText('1');
 await expect(rows.nth(1)).toContainText('MTV Libertad');
 expect(await rows.nth(1).locator('td').allTextContents()).toEqual(expect.arrayContaining(['1','1','1','—']));
 for(const name of ['Calidad por obra','Especialidades','Configuración por obra'])await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
test('desde el centro se entra a la calidad de una obra, sin opciones de configuración',async({page})=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'Ver calidad de MTV Libertad'}).click();
 await expect(page.getByRole('heading',{name:'Calidad por obra',exact:true})).toBeVisible();
 await expect(page.getByLabel('Obra',{exact:true})).toHaveValue('MTV Libertad');
 await expect(page.getByRole('button',{name:'Configuración de especialidades'})).toHaveCount(0);
 await page.getByRole('button',{name:'Protocolos por especialidad'}).click();
 await page.getByRole('button',{name:'Abrir especialidad Pilas de grava'}).click();
 await expect(page.getByRole('button',{name:'Jornadas y protocolos'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Configurar/})).toHaveCount(0);
 await page.getByRole('button',{name:'Volver',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Calidad Global',exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
test('la configuración se hace obra por obra desde el centro',async({page})=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'Configurar calidad de MTV Libertad'}).click();
 await expect(page.getByRole('heading',{name:'Configuración por obra',exact:true})).toBeVisible();
 await expect(page.getByLabel('Obra a configurar')).toHaveValue('MTV Libertad');
 await expect(page.getByRole('button',{name:'Agregar especialidad',exact:true})).toBeVisible();
 // Pilas de grava abre directo en su configuración: sin pestañas de trabajo ni botón para crear protocolos.
 await page.getByRole('button',{name:'Configurar especialidad Pilas de grava'}).click();
 await expect(page.getByRole('navigation',{name:'Secciones de configuración'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Pilas y coordenadas'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Jornadas y protocolos'})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Nuevo protocolo'})).toHaveCount(0);
 await page.getByRole('button',{name:'Volver a las especialidades de la obra'}).click();
 // Una especialidad propia muestra sus partidas y formatos, no la lista de protocolos.
 await page.getByRole('button',{name:'Configurar especialidad Hormigón armado'}).click();
 await expect(page.getByRole('button',{name:'Agregar tipo de protocolo'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Crear protocolo'})).toHaveCount(0);
 // Cambiar de obra muestra las especialidades de esa obra.
 await page.getByLabel('Obra a configurar').selectOption('Edificio Asturias');
 await expect(page.getByText(/no tiene especialidades configuradas\. Agrega la primera/)).toBeVisible();
 expect(await page.evaluate(()=>window.__rpc.some(c=>c.work===2&&c.action==='state'))).toBe(true);
 expect(errors).toEqual([]);
});
test('los criterios generales de cada especialidad están en el centro',async({page})=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'Especialidades',exact:true}).click();
 await expect(page.getByRole('form',{name:'Configuración general de Pilas de grava'}).getByLabel('Factor de compactación')).toHaveValue('1,3');
 expect(errors).toEqual([]);
});
test('Calidad dentro de una obra no ofrece configurar especialidades',async({page})=>{
 const errors=await open(page,'?vista=obra');
 await expect(page.getByRole('button',{name:'Resumen',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Configuración de especialidades'})).toHaveCount(0);
 await page.getByRole('button',{name:'Protocolos por especialidad'}).click();
 await expect(page.getByRole('heading',{name:'Especialidades de la obra'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Agregar (otra )?especialidad|Configurar/})).toHaveCount(0);
 await page.getByRole('button',{name:'Abrir especialidad Hormigón armado'}).click();
 await expect(page.getByRole('button',{name:'Crear protocolo'})).toBeVisible();
 await expect(page.getByRole('button',{name:/Configurar/})).toHaveCount(0);
 expect(errors).toEqual([]);
});
test('sin permiso de configuración, el centro lo dice en vez de mostrar opciones',async({page})=>{
 const errors=await open(page,'?rol=consulta');
 await page.getByRole('button',{name:'Configurar calidad de MTV Libertad'}).click();
 await expect(page.getByRole('button',{name:'Agregar especialidad',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Configurar especialidad Pilas de grava'}).click();
 await expect(page.getByText('Tu rol no tiene permiso para configurar esta especialidad en la obra.')).toBeVisible();
 expect(errors).toEqual([]);
});
