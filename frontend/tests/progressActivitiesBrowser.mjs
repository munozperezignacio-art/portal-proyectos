import {chromium} from 'playwright';import assert from 'node:assert/strict';
// Requiere `npx vite --host 127.0.0.1 --port 4181`. CHROME_PATH permite usar un navegador ya instalado.
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});try{for(const width of [1280,390]){
 const page=await browser.newPage({viewport:{width,height:1100}});await page.route('https://**/*',r=>r.abort());await page.goto('http://127.0.0.1:4181/e2e/fixtures/progress-activities.html');await page.evaluate(()=>localStorage.clear());
 const open=n=>page.getByRole('button',{name:'Reporte del día',exact:true}).nth(n).click();
 assert.equal(await page.getByRole('button',{name:'Agregar actividad',exact:true}).count(),0);await open(0);
 const share=page.getByRole('button',{name:/ompartir por WhatsApp/});
 await page.getByText('Agrega al menos una actividad para compartir.').waitFor();assert.ok(await share.isDisabled());
 const rows=[['08:00','08:30','Charla y HCR'],['08:30','13:00','Pilas de grava'],['13:00','14:00','Almuerzo'],['14:00','18:00','Pilas de grava']];
 for(let i=0;i<rows.length;i++){await page.getByRole('button',{name:'Agregar actividad',exact:true}).click();if(i)assert.equal(await page.getByLabel(`Inicio ${i+1}`,{exact:true}).inputValue(),rows[i-1][1]);await page.getByLabel(`Inicio ${i+1}`,{exact:true}).fill(rows[i][0]);await page.getByLabel(`Término ${i+1}`,{exact:true}).fill(rows[i][1]);await page.getByLabel(`Actividad ${i+1}`,{exact:true}).fill(rows[i][2]);}
 await page.getByText('Total registrado: 10 h').waitFor();await page.getByText('4 h 30 min · Partida de la obra').waitFor();
 // Formato 24 horas sin AM/PM: basta escribir los números.
 await page.getByLabel('Término 4',{exact:true}).fill('1800');assert.equal(await page.getByLabel('Término 4',{exact:true}).inputValue(),'18:00');await page.getByLabel('Término 4',{exact:true}).fill('18');await page.getByLabel('Actividad 4',{exact:true}).focus();assert.equal(await page.getByLabel('Término 4',{exact:true}).inputValue(),'18:00');
 // Cerrar con cambios avisa en vez de perderlos.
 await page.keyboard.press('Escape');await page.getByText('Tienes actividades sin guardar.').waitFor();await page.getByRole('button',{name:'Seguir editando'}).click();assert.equal(await page.getByLabel('Inicio 4',{exact:true}).inputValue(),'14:00');
 // Un solo paso: guarda y abre WhatsApp.
 await page.getByRole('button',{name:'Guardar y compartir por WhatsApp'}).click();await page.getByText('Actividades y tiempos guardados.').waitFor();
 const message=new URL(await page.evaluate(()=>window.shared)).searchParams.get('text');
 for(const text of ['*Actividades del día* (10 h)','08:00 a 08:30 · Charla y HCR (30 min)','14:00 a 18:00 · Pilas de grava (4 h)','*Pilas de grava*: 25 UND hoy (8,33 %)','Acumulado 25 de 300 UND (8,33 %) · Faltan 275 UND','Saludos, Ana Rojas'])assert.ok(message.includes(text),text);
 assert.match(message,/^Buen(os días|as tardes|as noches)\. Reporte de avance del \*20-11-2026\*, obra \*CAM Coquimbo\*\./);
 // El día es uno solo: el otro reporte de la misma fecha muestra las mismas actividades.
 await page.reload();await open(1);await page.getByLabel('Inicio 1',{exact:true}).waitFor();assert.equal(await page.getByLabel('Inicio 1',{exact:true}).inputValue(),'08:00');assert.equal(await page.getByLabel('Inicio 4',{exact:true}).inputValue(),'14:00');assert.equal(await page.locator('datalist option').count(),3);
 assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('activity-test-41'))).entries.length,4);assert.equal(await page.evaluate(()=>localStorage.getItem('activity-test-42')),null);
 // El error se marca en la fila y bloquea compartir.
 await page.getByLabel('Inicio 2',{exact:true}).fill('08:15');await page.getByText('Se cruza con 08:00 a 08:30 Charla y HCR.').waitFor();await page.getByText('Corrige las actividades marcadas para compartir.').waitFor();assert.ok(await share.isDisabled());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:`tests/artifacts/progress-activities-${width}.png`});
 await page.getByLabel('Cerrar reporte del día').click();await page.getByRole('button',{name:'Salir sin guardar'}).click();assert.equal(await page.getByRole('dialog').count(),0);
 console.log(`${width}: PASS day view shared by reports, save and share in one step, row errors, unsaved-changes warning`);await page.close();
}}finally{await browser.close();}
