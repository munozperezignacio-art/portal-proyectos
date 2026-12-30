import {test,expect} from '@playwright/test';
async function open(page,answer){
 const calls=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/__specialty-defaults',async route=>{const body=route.request().postDataJSON();calls.push(body);await route.fulfill({json:answer(body)});});
 await page.route('https://**',route=>route.abort());
 await page.goto('/e2e/fixtures/quality-specialty-defaults.html');
 return {calls,errors};
}
test('Calidad define una vez el factor de compactación y la tolerancia de Pilas de grava',async({page})=>{
 const {calls,errors}=await open(page,body=>body.action==='read'?{data:{datos:{factor_compactacion:1.25,tolerancia_inferior:5,tolerancia_superior:5}},error:null}:{data:null,error:null});
 const form=page.getByRole('form',{name:'Configuración general de Pilas de grava'});
 await expect(form.getByLabel('Factor de compactación')).toHaveValue('1,25');
 expect(calls[0]).toEqual({table:'calidad_especialidades_config',action:'read',filters:{empresa:'A',especialidad:'pilas_grava'}});
 // The example follows what is typed: 10 m³ × 1,3 = 13 m³, conforming between 11,7 and 14,3 m³.
 await form.getByLabel('Factor de compactación').fill('1,3');
 await form.getByLabel('Tolerancia hacia abajo (%)').fill('10');
 await form.getByLabel('Tolerancia hacia arriba (%)').fill('10');
 const example=form.getByRole('status',{name:'Ejemplo del rango'});
 await expect(example).toContainText('13 m³');
 await expect(example).toContainText('entre 11,7 y 14,3 m³');
 await form.getByLabel('Tolerancia hacia arriba (%)').fill('-4');
 await form.getByRole('button',{name:'Guardar configuración'}).click();
 await expect(form.getByText(/tolerancia hacia arriba debe ser un porcentaje/)).toBeVisible();
 expect(calls.filter(c=>c.action==='save')).toEqual([]);
 await form.getByLabel('Tolerancia hacia arriba (%)').fill('15');
 await form.getByRole('button',{name:'Guardar configuración'}).click();
 await expect(form.getByText(/Configuración guardada/)).toBeVisible();
 expect(calls.find(c=>c.action==='save')).toEqual({table:'calidad_especialidades_config',action:'save',row:{empresa:'A',especialidad:'pilas_grava',datos:{factor_compactacion:1.3,tolerancia_inferior:10,tolerancia_superior:15}},options:{onConflict:'empresa,especialidad'}});
 expect(errors).toEqual([]);
});
test('quien no administra la empresa ve por qué no se guardó',async({page})=>{
 const {errors}=await open(page,body=>body.action==='read'?{data:null,error:null}:{data:null,error:{code:'42501',message:'new row violates row-level security policy'}});
 const form=page.getByRole('form',{name:'Configuración general de Pilas de grava'});
 await form.getByLabel('Factor de compactación').fill('1,3');
 await form.getByRole('button',{name:'Guardar configuración'}).click();
 await expect(form.getByText(/Solo un administrador de la empresa/)).toBeVisible();
 expect(errors).toEqual([]);
});
test('si la base de datos aún no tiene la tabla, la pantalla lo dice y no deja guardar',async({page})=>{
 const {errors}=await open(page,()=>({data:null,error:{code:'PGRST205',message:"Could not find the table 'public.calidad_especialidades_config' in the schema cache"}}));
 const form=page.getByRole('form',{name:'Configuración general de Pilas de grava'});
 await expect(form.getByText(/todavía no está habilitada en la base de datos/)).toBeVisible();
 await expect(form.getByRole('button',{name:'Guardar configuración'})).toBeDisabled();
 expect(errors).toEqual([]);
});
