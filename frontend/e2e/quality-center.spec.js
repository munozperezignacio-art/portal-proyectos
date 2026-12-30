import {test,expect} from '@playwright/test';
// Calidad global es el centro de calidad: estado de las obras activas y, en Especialidades, todo lo de las
// especialidades (protocolos, configuración y criterios, generales o por obra). Dentro de una obra, Calidad solo opera.
async function open(page,search=''){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',route=>route.abort());
 await page.goto('/e2e/fixtures/quality-center.html'+search);
 return errors;
}
test('el centro resume las obras activas y deja las terminadas aparte',async({page})=>{
 const errors=await open(page);
 await expect(page.getByRole('heading',{name:'Calidad Global',exact:true})).toBeVisible();
 const state=page.getByRole('region',{name:'Estado de calidad por obra'}),rows=state.locator('tbody tr');
 await expect(rows).toHaveCount(3);
 // Asturias: 1 NC abierta y vencida. MTV: 1 PAC, 1 RDI pendiente, 1 NC abierta (la cerrada no cuenta).
 await expect(rows.nth(0)).toContainText('Edificio Asturias');
 await expect(rows.nth(0).locator('td').nth(4)).toHaveText('1');
 await expect(rows.nth(1)).toContainText('MTV Libertad');
 await expect(state).not.toContainText('Galpón Maipú');
 // La NC vencida de la obra terminada no entra en el total de la empresa.
 await expect(page.getByText('NC vencidas',{exact:true}).first().locator('xpath=../..')).toContainText('1');
 await state.getByRole('button',{name:'Ver obras terminadas (1)'}).click();
 await expect(rows).toHaveCount(1);
 await expect(rows.nth(0)).toContainText('Galpón Maipú');
 await state.getByRole('button',{name:'Volver a obras activas'}).click();
 await expect(rows).toHaveCount(3);
 for(const name of ['Calidad por obra','Especialidades'])await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
test('Calidad por obra muestra PAC, RDI, recepciones y NC; las especialidades no están ahí',async({page})=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'Ver calidad de MTV Libertad'}).click();
 await expect(page.getByRole('heading',{name:'Calidad por obra',exact:true})).toBeVisible();
 await expect(page.getByLabel('Obra',{exact:true})).toHaveValue('MTV Libertad');
 await expect(page.getByRole('button',{name:'No conformidades',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Protocolos por especialidad'})).toHaveCount(0);
 await page.getByRole('button',{name:'Volver',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Calidad Global',exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});
test('Especialidades reúne los protocolos y la configuración de cada obra',async({page})=>{
 const errors=await open(page);
 await page.getByRole('button',{name:'Especialidades de MTV Libertad'}).click();
 await expect(page.getByRole('heading',{name:'Especialidades',exact:true})).toBeVisible();
 await expect(page.getByLabel('Obra',{exact:true})).toHaveValue('MTV Libertad');
 await expect(page.getByRole('button',{name:'Agregar especialidad',exact:true})).toBeVisible();
 // Abrir: se trabaja en los protocolos, sin configuración a la vista.
 await page.getByRole('button',{name:'Abrir especialidad Pilas de grava'}).click();
 await expect(page.getByRole('button',{name:'Jornadas y protocolos'})).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Secciones de configuración'})).toHaveCount(0);
 await page.getByRole('button',{name:'Volver a las especialidades de la obra'}).click();
 // Configurar: abre directo en la configuración, sin pestañas de trabajo.
 await page.getByRole('button',{name:'Configurar especialidad Pilas de grava'}).click();
 await expect(page.getByRole('navigation',{name:'Secciones de configuración'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Pilas y coordenadas'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Jornadas y protocolos'})).toHaveCount(0);
 await page.getByRole('button',{name:'Volver a las especialidades de la obra'}).click();
 // Una especialidad propia: Configurar muestra partidas y formatos; Abrir, sus protocolos.
 await page.getByRole('button',{name:'Configurar especialidad Hormigón armado'}).click();
 await expect(page.getByRole('button',{name:'Agregar tipo de protocolo'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Crear protocolo'})).toHaveCount(0);
 await page.getByRole('button',{name:'Volver a las especialidades de la obra'}).click();
 await page.getByRole('button',{name:'Abrir especialidad Hormigón armado'}).click();
 await expect(page.getByRole('button',{name:'Crear protocolo'})).toBeVisible();
 // Cambiar de obra muestra las especialidades de esa obra.
 await page.getByLabel('Obra',{exact:true}).selectOption('Edificio Asturias');
 await expect(page.getByText(/no tiene especialidades configuradas\. Agrega la primera/)).toBeVisible();
 expect(await page.evaluate(()=>window.__rpc.some(c=>c.work===2&&c.action==='state'))).toBe(true);
 expect(errors).toEqual([]);
});
test('el factor de compactación y las tolerancias se pueden definir por obra',async({page})=>{
 const errors=await open(page);
 // Sin obra elegida: criterios generales de la empresa (1,3 y ±10 %).
 await page.getByRole('button',{name:'Especialidades',exact:true}).click();
 await expect(page.getByRole('form',{name:'Configuración general de Pilas de grava'}).getByLabel('Factor de compactación')).toHaveValue('1,3');
 await page.getByLabel('Obra',{exact:true}).selectOption('MTV Libertad');
 await page.getByRole('button',{name:'Configurar especialidad Pilas de grava'}).click();
 await page.getByRole('button',{name:'Criterios de aceptación'}).click();
 const form=page.getByRole('form',{name:'Criterios de aceptación de esta obra'}),example=form.getByRole('status',{name:'Ejemplo del rango'});
 // La obra parte con los generales: 10 m³ × 1,3 = 13 m³, entre 11,7 y 14,3.
 await expect(form.getByLabel('Factor de compactación')).toHaveValue('');
 await expect(example).toContainText('13 m³');
 await form.getByLabel('Factor de compactación').fill('1,2');
 await form.getByLabel('Tolerancia hacia arriba (%)').fill('5');
 await expect(example).toContainText('12 m³');
 await expect(example).toContainText('entre 10,8 y 12,6 m³');
 await form.getByRole('button',{name:'Guardar criterios de la obra'}).click();
 await expect(form.getByText('Criterios guardados para esta obra.')).toBeVisible();
 const saved=await page.evaluate(()=>window.__rpc.filter(c=>c.action==='protocol_defaults').at(-1));
 // Se guarda en la partida de la obra y conserva sus otros datos (diámetro, insumos).
 expect(saved.work).toBe(1);
 expect(saved.data.datos_fijos).toMatchObject({diametro:'0,66',factor_compactacion:1.2,tolerancia_superior:5,insumos:[{nombre:'Grava',unidad:'M3'}]});
 expect(saved.data.datos_fijos).not.toHaveProperty('tolerancia_inferior');
 await expect(page.getByRole('button',{name:'Criterios de aceptación'})).toContainText('Propios de esta obra');
 await form.getByRole('button',{name:'Usar los generales de la empresa'}).click();
 await expect(form.getByText(/vuelve a usar los criterios generales/)).toBeVisible();
 expect(await page.evaluate(()=>window.__rpc.filter(c=>c.action==='protocol_defaults').at(-1).data.datos_fijos)).toEqual({diametro:'0,66',insumos:[{nombre:'Grava',unidad:'M3'}]});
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
 await page.getByRole('button',{name:'Especialidades de MTV Libertad'}).click();
 await expect(page.getByRole('button',{name:'Agregar especialidad',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Configurar especialidad Pilas de grava'}).click();
 await expect(page.getByText('Tu rol no tiene permiso para configurar esta especialidad en la obra.')).toBeVisible();
 expect(errors).toEqual([]);
});
