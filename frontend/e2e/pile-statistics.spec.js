import {test,expect} from '@playwright/test';
// Two buildings of 6×8 piles 2 m apart, Ø 1 m (0.785 m³ per metre), project length 10 m for the whole work.
// Day 1 (01-12) leaves row 0 of Edificio A as designed; day 2 (05-12) leaves row 1 with one pile of each flag.
// The company accepts gravel within ±5 % of the geometric volume (factor 1) unless a test says otherwise.
const CRITERIA={factor_compactacion:1,tolerancia_inferior:5,tolerancia_superior:5};
function fixture(fixed={diametro:'1',longitud_proyecto:'10'}){
 const elements=[],byKey={};
 for(const [b,frente] of ['Edificio A','Edificio B'].entries())for(let r=0;r<6;r++)for(let c=0;c<8;c++){
  const numero=String(b*48+r*8+c+1),e={id:`p${numero}`,partida_id:1,numero,etapa:'General',norte:5921000+r*2,este:668100+b*30+c*2,frente,longitud_diseno:null,sesion_id:null,topografia:{}};
  elements.push(e);byKey[`${b}:${r}:${c}`]=e.id;}
 elements.push({id:'x1',partida_id:2,numero:'900',etapa:'General',norte:5921020,este:668100,frente:'Anexo',longitud_diseno:6,sesion_id:null,topografia:{}});
 const row=(key,longitud,volumen)=>({element_id:byKey[key],longitud,volumen,paladas:10,terminada:true});
 const sessions=[
  {id:'s1',partida_id:1,fecha:'2026-12-01',estado:'cerrada',datos:{pilas:Array.from({length:8},(_,c)=>row(`0:0:${c}`,10,7.8))}},
  {id:'s2',partida_id:1,fecha:'2026-12-05',estado:'cerrada',datos:{pilas:[row('0:1:0',10,7.8),row('0:1:1',10,9.5),row('0:1:2',8,6),row('0:1:3',7.5,9),row('0:1:4',10,6),...[5,6,7].map(c=>row(`0:1:${c}`,10,7.8))]}},
  {id:'s3',partida_id:1,fecha:'2026-12-09',estado:'abierta',datos:{pilas:[row('1:0:0',10,7.8)]}},
 ];
 return {settings:[{obra_id:7,partida_id:1,datos_fijos:fixed},{obra_id:7,partida_id:2,datos_fijos:fixed}],elements,sessions,protocols:[]};
}
async function open(page,state,criteria=CRITERIA){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/__pile-state',async route=>{expect(route.request().postDataJSON()).toEqual({name:'specialty_api',payload:{p_work:7,p_action:'state',p_data:{}}});await route.fulfill({json:{data:state,error:null}});});
 await page.route('**/__pile-defaults',async route=>{expect(route.request().postData()).toBe('calidad_especialidades_config');await route.fulfill({json:criteria?{data:{datos:criteria},error:null}:{data:null,error:{code:'PGRST205',message:"Could not find the table 'public.calidad_especialidades_config' in the schema cache"}}});});
 await page.route('https://**',route=>route.abort());
 await page.goto('/e2e/fixtures/pile-statistics.html');
 return errors;
}
const count=(page,label)=>page.getByRole('list',{name:'Leyenda de cumplimiento'}).getByRole('listitem').filter({hasText:label});

test('el plano 2D distingue grava fuera del rango y largo inferior al de proyecto',async({page})=>{
 const errors=await open(page,fixture());
 await expect(page.getByRole('status').first()).toContainText('16 de 97 pilas ejecutadas');
 await expect(count(page,'Conforme')).toContainText('12');
 await expect(count(page,'Más grava que el rango')).toContainText('1');
 await expect(count(page,'Menos grava que el rango')).toContainText('1');
 await expect(count(page,'Largo inferior al de proyecto')).toContainText('1');
 await expect(count(page,'Largo inferior y grava fuera de rango')).toContainText('1');
 await expect(count(page,'Por ejecutar')).toContainText('81');
 const plan=page.getByRole('group',{name:'Plano de pilas ejecutadas y pendientes'});
 await expect(plan.getByRole('button')).toHaveCount(97);
 // Each flag has its own colour on the plan.
 for(const [numero,fill] of [['9','#10b981'],['10','#f59e0b'],['11','#ef4444'],['12','#7c3aed'],['13','#0ea5e9'],['17','#ffffff']])
  await expect(plan.getByRole('button',{name:`Pila ${numero} · Edificio A`,exact:true}).locator('circle')).toHaveAttribute('fill',fill);
 await plan.getByRole('button',{name:'Pila 11 · Edificio A',exact:true}).click();
 const detail=page.getByRole('status',{name:'Detalle de la pila'});
 await expect(detail).toContainText('Largo inferior al de proyecto · ejecutada el 05-12-2026');
 await expect(detail).toContainText('8 m · faltan 2 m');
 await plan.getByRole('button',{name:'Pila 10 · Edificio A',exact:true}).click();
 await expect(detail).toContainText('9,5 m³');
 await expect(detail).toContainText('7,85 m³ · conforme entre 7,46 y 8,25 m³');
 await expect(detail).toContainText('+21 % respecto de lo esperado');
 // Setting the conforming piles aside leaves only the flagged ones in colour.
 await page.getByRole('group',{name:'Mostrar'}).getByRole('button',{name:/Solo con observaciones/}).click();
 await expect(plan.getByRole('button',{name:'Pila 9 · Edificio A',exact:true}).locator('circle')).toHaveAttribute('fill','#f1f5f9');
 await expect(plan.getByRole('button',{name:'Pila 11 · Edificio A',exact:true}).locator('circle')).toHaveAttribute('fill','#ef4444');
 await page.getByRole('group',{name:'Mostrar'}).getByRole('button',{name:'Todas'}).click();
 // The cutoff date rewinds the plan; an open day never counts.
 await page.getByLabel('Fecha del visor').fill('2026-12-02');
 await expect(page.getByRole('status').first()).toContainText('8 de 97 pilas ejecutadas');
 await page.getByLabel('Fecha del visor').fill('2026-12-10');
 // Filtering by structure redraws only that building.
 await page.getByRole('group',{name:'Estructura',exact:true}).getByRole('button',{name:/Edificio B/}).click();
 await expect(plan.getByRole('button')).toHaveCount(48);
 await expect(page.getByRole('status').first()).toContainText('0 de 48 pilas ejecutadas');
 await page.getByLabel('Partida',{exact:true}).selectOption('2');
 await expect(plan.getByRole('button')).toHaveCount(1);
 expect(errors).toEqual([]);
});

test('la vista 3D gira, se filtra por estructura y muestra el detalle de la pila tocada',async({page})=>{
 const errors=await open(page,fixture());
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Vista 3D'}).click();
 const canvas=page.getByRole('img',{name:/Vista 3D de pilas ejecutadas y pendientes/});
 await expect(canvas).toBeVisible();
 const painted=()=>canvas.evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,h=0;for(let i=0;i<d.length;i+=4)if(d[i+3]){n++;h=(h*31+d[i]+d[i+1]*3+d[i+2]*7+i)%1000000007;}return {n,h};});
 const before=await painted();
 expect(before.n).toBeGreaterThan(1000);
 // Dragging turns the field.
 // On a phone the drawing starts below the fold: bring it into view before dragging over it.
 await canvas.scrollIntoViewIfNeeded();
 const box=await canvas.boundingBox();
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+90,box.y+box.height/2+25,{steps:5});await page.mouse.up();
 await expect.poll(async()=>(await painted()).h).not.toBe(before.h);
 // In plan view the piles sit where the 2D plan draws them: pile 11 (row 1, column 2 of Edificio A) can be picked.
 await page.getByRole('group',{name:'Estructura',exact:true}).getByRole('button',{name:/Edificio A/}).click();
 await page.getByRole('group',{name:'Vista de la cámara'}).getByRole('button',{name:'Planta'}).click();
 const spot=await canvas.evaluate(c=>{const w=c.clientWidth,h=c.clientHeight,R=Math.hypot(8.5,6.5),s=Math.min((w-110)/(2*R),(h-48)/Math.hypot(2*R,10));return {x:w/2+(4-7)*s,y:h/2-(2-5)*s};});
 await canvas.click({position:spot});
 const detail=page.getByRole('status',{name:'Detalle de la pila'});
 await expect(detail).toContainText('Pila 11 · Edificio A');
 await expect(detail).toContainText('faltan 2 m');
 await page.getByRole('button',{name:'Profundidad ×2'}).click();
 await page.getByRole('group',{name:'Vista de la cámara'}).getByRole('button',{name:'Lateral'}).click();
 await page.getByRole('group',{name:'Colorear por'}).getByRole('button',{name:'Profundidad'}).click();
 await expect(page.getByText('7,5 m',{exact:true})).toBeVisible();
 await canvas.focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('+');
 await page.getByRole('button',{name:'Restablecer la vista 3D'}).click();
 await expect(page.getByRole('group',{name:'Vista de la cámara'}).getByRole('button',{name:'Isométrica'})).toHaveAttribute('aria-pressed','true');
 expect(errors).toEqual([]);
});

test('sin diámetro ni largo de proyecto el visor avisa dónde ingresarlos y no inventa colores',async({page})=>{
 const errors=await open(page,fixture({}));
 await expect(page.getByText(/Falta el diámetro de las pilas/)).toBeVisible();
 await expect(page.getByText(/16 pilas ejecutadas no tienen largo de proyecto/)).toBeVisible();
 await expect(count(page,'Ejecutada sin datos para evaluar')).toContainText('16');
 await expect(count(page,'Conforme')).toContainText('0');
 expect(errors).toEqual([]);
});

test('el factor de compactación y la tolerancia de la empresa definen el rango conforme',async({page})=>{
 // Geometric 7,85 m³ × 1,2 = 9,42 m³ expected; conforming between 8,48 (−10 %) and 9,90 m³ (+5 %).
 const errors=await open(page,fixture(),{factor_compactacion:1.2,tolerancia_inferior:10,tolerancia_superior:5});
 await expect(count(page,'Menos grava que el rango')).toContainText('13');
 await expect(count(page,'Conforme')).toContainText('1');
 await expect(page.getByText(/factor de compactación 1,2\. Es conforme entre −10 % y \+5 %/)).toBeVisible();
 const plan=page.getByRole('group',{name:'Plano de pilas ejecutadas y pendientes'});
 await plan.getByRole('button',{name:'Pila 10 · Edificio A',exact:true}).click();
 const detail=page.getByRole('status',{name:'Detalle de la pila'});
 await expect(detail).toContainText('Conforme');
 await expect(detail).toContainText('9,42 m³ · conforme entre 8,48 y 9,9 m³');
 expect(errors).toEqual([]);
});

test('sin la configuración general el visor compara contra el volumen geométrico',async({page})=>{
 const errors=await open(page,fixture(),null);
 await expect(page.getByText(/factor de compactación 1\. Es conforme entre −0 % y \+0 %/)).toBeVisible();
 await expect(count(page,'Más grava que el rango')).toContainText('1');
 expect(errors).toEqual([]);
});

test('la leyenda permite ver solo más grava, menos grava o largo corto, con escala de color',async({page})=>{
 const errors=await open(page,fixture());
 const plan=page.getByRole('group',{name:'Plano de pilas ejecutadas y pendientes'}),legend=page.getByRole('list',{name:'Leyenda de cumplimiento'});
 const fill=numero=>plan.getByRole('button',{name:`Pila ${numero} · Edificio A`,exact:true}).locator('circle');
 const scale=page.getByRole('status',{name:'Escala de color'});
 // Over the range: pile 10 (+21 %) is the mildest and pile 12 (+52,8 %, also short) the worst.
 await legend.getByRole('button',{name:/Más grava que el rango/}).click();
 await expect(scale).toContainText('Grava sobre lo esperado');
 await expect(scale).toContainText('21 %');await expect(scale).toContainText('52,8 %');await expect(scale).toContainText('2 pilas');
 await expect(fill('10')).toHaveAttribute('fill','rgb(253,230,138)');
 await expect(fill('12')).toHaveAttribute('fill','rgb(154,52,18)');
 for(const numero of ['9','11','13','17'])await expect(fill(numero)).toHaveAttribute('fill','#f1f5f9');
 // Under the range: one pile, so it takes the strongest colour.
 await legend.getByRole('button',{name:/Menos grava que el rango/}).click();
 await expect(scale).toContainText('23,6 %');await expect(scale).toContainText('1 pila,');
 await expect(fill('13')).toHaveAttribute('fill','rgb(12,74,110)');
 await expect(fill('10')).toHaveAttribute('fill','#f1f5f9');
 // Short piles are graded by the metres they miss: pile 11 misses 2 m and pile 12 misses 2,5 m.
 await legend.getByRole('button',{name:/Largo inferior al de proyecto/}).click();
 await expect(scale).toContainText('Largo que faltó');await expect(scale).toContainText('2 m');await expect(scale).toContainText('2,5 m');
 await expect(fill('11')).toHaveAttribute('fill','rgb(254,202,202)');
 await expect(fill('12')).toHaveAttribute('fill','rgb(127,29,29)');
 // The same selection carries over to 3D, and leaving it brings every colour back.
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Vista 3D'}).click();
 await expect(page.getByRole('img',{name:/Vista 3D de pilas/})).toBeVisible();
 await expect(legend.getByRole('button',{name:/Largo inferior al de proyecto/})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Plano 2D'}).click();
 await scale.getByRole('button',{name:'Volver a ver todas'}).click();
 await expect(fill('9')).toHaveAttribute('fill','#10b981');
 await expect(fill('11')).toHaveAttribute('fill','#ef4444');
 expect(errors).toEqual([]);
});

test('la vista 3D se desplaza al elegir Mover y arrastrar',async({page})=>{
 await open(page,fixture());
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Vista 3D'}).click();
 const canvas=page.getByRole('img',{name:/Vista 3D de pilas/});
 await canvas.scrollIntoViewIfNeeded();
 await expect(canvas).toHaveAttribute('data-pan','0,0');
 const tools=page.getByRole('group',{name:'Al arrastrar'});
 await expect(tools.getByRole('button',{name:'Girar'})).toHaveAttribute('aria-pressed','true');
 await tools.getByRole('button',{name:'Mover'}).click();
 const box=await canvas.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+60,y+40,{steps:5});await page.mouse.up();
 await expect(canvas).not.toHaveAttribute('data-pan','0,0');
 // Dragging in this mode slides the drawing and does not turn it: the camera chip stays on.
 await expect(page.getByRole('group',{name:'Vista de la cámara'}).getByRole('button',{name:'Isométrica'})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Restablecer la vista 3D'}).click();
 await expect(canvas).toHaveAttribute('data-pan','0,0');
});

test('la leyenda también deja ver solo las conformes o las por ejecutar',async({page})=>{
 const errors=await open(page,fixture());
 const plan=page.getByRole('group',{name:'Plano de pilas ejecutadas y pendientes'}),legend=page.getByRole('list',{name:'Leyenda de cumplimiento'});
 const fill=numero=>plan.getByRole('button',{name:`Pila ${numero} · Edificio A`,exact:true}).locator('circle');
 const chosen=page.getByRole('status',{name:'Estado seleccionado'});
 await legend.getByRole('button',{name:/Conforme/}).click();
 await expect(chosen).toContainText('Conforme');
 await expect(fill('9')).toHaveAttribute('fill','#10b981');
 for(const numero of ['10','11','13','17'])await expect(fill(numero)).toHaveAttribute('fill','#f1f5f9');
 // The "Mostrar" filter gives way to the state picked in the key.
 await expect(page.getByRole('group',{name:'Mostrar'})).toHaveCount(0);
 await legend.getByRole('button',{name:/Por ejecutar/}).click();
 await expect(chosen).toContainText('Por ejecutar');
 await expect(fill('17')).toHaveAttribute('fill','#ffffff');
 await expect(fill('9')).toHaveAttribute('fill','#f1f5f9');
 // The pick carries over to 3D, and leaving it brings every colour back.
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Vista 3D'}).click();
 await expect(legend.getByRole('button',{name:/Por ejecutar/})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Plano 2D'}).click();
 await chosen.getByRole('button',{name:'Volver a ver todas'}).click();
 await expect(fill('9')).toHaveAttribute('fill','#10b981');
 await expect(page.getByRole('group',{name:'Mostrar'})).toBeVisible();
 expect(errors).toEqual([]);
});

test('el visor se abre en pantalla completa con las opciones y la leyenda encima',async({page})=>{
 const errors=await open(page,fixture());
 const viewer=page.getByRole('region',{name:'Visor de avance de pilas'}),size=page.viewportSize();
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Vista 3D'}).click();
 await page.getByRole('button',{name:'Ver en pantalla completa'}).click();
 // The drawing takes the whole screen.
 const canvas=page.getByRole('img',{name:/Vista 3D de pilas/});
 await expect.poll(async()=>(await canvas.boundingBox()).height).toBeGreaterThanOrEqual(size.height-2);
 expect((await viewer.boundingBox()).width).toBeGreaterThanOrEqual(size.width-2);
 // Options and key stay at hand: open them if the screen is narrow and they start folded.
 const options=page.getByRole('button',{name:/opciones/}),key=page.getByRole('button',{name:/Leyenda y detalle/});
 if(await options.getAttribute('aria-expanded')==='false')await options.click();
 await expect(page.getByLabel('Fecha del visor')).toBeVisible();
 await options.click();
 await expect(page.getByLabel('Fecha del visor')).toHaveCount(0);
 if(await key.getAttribute('aria-expanded')==='false')await key.click();
 const legend=page.getByRole('list',{name:'Leyenda de cumplimiento'});
 await legend.getByRole('button',{name:/Conforme/}).click();
 await expect(page.getByRole('status',{name:'Estado seleccionado'})).toContainText('Conforme');
 await key.click();
 await expect(legend).toHaveCount(0);
 // The 2D plan fills the screen too, and leaving brings the page layout back with the same choices.
 await page.getByRole('group',{name:'Tipo de vista'}).getByRole('button',{name:'Plano 2D'}).click();
 await expect.poll(async()=>(await page.getByRole('group',{name:'Plano de pilas ejecutadas y pendientes'}).boundingBox()).height).toBeGreaterThanOrEqual(size.height-2);
 await page.getByRole('button',{name:'Salir de pantalla completa'}).click();
 await expect(page.getByRole('button',{name:'Ver en pantalla completa'})).toBeVisible();
 await expect(page.getByRole('list',{name:'Leyenda de cumplimiento'}).getByRole('button',{name:/Conforme/})).toHaveAttribute('aria-pressed','true');
 expect(errors).toEqual([]);
});
