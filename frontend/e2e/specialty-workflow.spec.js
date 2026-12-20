import {test,expect} from '@playwright/test';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
// Responsibilities are assigned by role (Responsabilidades por módulo), never per person.
const ROLE_DUTIES=[['Ejecución','ejecucion'],['Topografía','topografia'],['Oficina Técnica','calidad']];
test('jornada → topografía → protocolo, sin duplicar avance',async({page})=>{
 test.setTimeout(90000);const db=new PGlite();
 const source=await readFile('scripts/specialty-reporting.test.mjs','utf8');await db.exec(source.match(/await db.exec\(`([\s\S]*?)`\);/)[1]);
 await db.exec(`create table if not exists roles(id integer primary key,empresa text,nombre text,archivado boolean,permisos jsonb default '{}');
 create or replace function private.obraxis_actor_can_manage_company(text) returns boolean language sql as $$select $1='A' and auth.uid()='00000000-0000-4000-8000-000000000001'::uuid$$;`);
 await db.exec(await readFile('../supabase/schema/specialty-reporting.sql','utf8'));
 await db.exec(await readFile('../supabase/schema/specialty-role-duties.sql','utf8'));
 // Explicit review before approval (protocol-review-flow). General quality protocols are out of scope here: minimal stubs.
 await db.exec(`create table private.quality_specialty_protocols(id uuid primary key,obra_id integer,estado text,revision integer,snapshot jsonb,fecha date);
 create function private.quality_specialties_api(p_work integer,p_action text,p_data jsonb) returns jsonb language plpgsql as $q$declare w public.obras;begin select * into w from public.obras where id=p_work;return jsonb_build_object('can_approve',false);end$q$;
 create or replace function private.obraxis_permission(text,text) returns boolean language sql as $$select case when $2 like 'obras.calidad.%' then $2=any(string_to_array(current_setting('test.quality_permissions',true),',')) else current_setting('test.can_create',true)='yes' end$$;`);
 await db.exec(await readFile('../supabase/schema/protocol-review-flow.sql','utf8'));
 await db.exec("delete from usuarios where id>1;insert into usuarios values(2,'00000000-0000-4000-8000-000000000002','A','Ejecutor','e','Ejecución',null,'Todas'),(3,'00000000-0000-4000-8000-000000000003','A','Topógrafo','t','Topografía',null,'Todas'),(4,'00000000-0000-4000-8000-000000000004','A','Calidad','q','Oficina Técnica',null,'Todas')");
 for(const [i,[name,duty]] of ROLE_DUTIES.entries())await db.query('insert into roles values($1,$2,$3,false,$4)',[i+1,'A',name,JSON.stringify({[`responsabilidad.especialidad.${duty}`]:true})]);
 await db.exec("set test.can_create='yes';set test.uid='00000000-0000-4000-8000-000000000001'");
 const rpc=async(action,data)=>(await db.query('select public.specialty_api(1,$1,$2) r',[action,JSON.stringify(data)])).rows[0].r;
 const call=(name,p)=>name==='protocol_review_api'?db.query('select public.protocol_review_api($1,$2,$3,$4) r',[p.p_work,p.p_kind,p.p_id,p.p_revision]).then(r=>r.rows[0].r):rpc(p.p_action,p.p_data);
 let queue=Promise.resolve();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.route('**/__specialty-test',route=>{const job=queue.then(async()=>{try{const {name,payload,actor}=route.request().postDataJSON();await db.exec(`set test.uid='00000000-0000-4000-8000-00000000000${actor}'`);await route.fulfill({json:{data:await call(name,payload),error:null}});}catch(e){await route.fulfill({json:{data:null,error:{message:e.message}}});}});queue=job.catch(()=>{});return job;});
 await page.route('https://**',route=>route.abort());await page.goto('/e2e/fixtures/specialty-workflow.html');
 await page.getByLabel('Inicio del registro por especialidad').fill('2026-01-01');
 await page.getByRole('button',{name:'Guardar configuración de especialidad'}).click();
 await expect.poll(async()=>(await rpc('state',{})).settings[0]?.activa_desde).toBe('2026-01-01');
 await rpc('catalog',{partida_id:1,rows:[{numero:'101',etapa:'1',norte:100,este:200,longitud_diseno:6}]});
 // Bucket volume is configured by Calidad for the work; it is a prerequisite for closing a day.
 await db.exec(`insert into private.specialty_quality_work(obra_id,datos) values(1,'{"volumen_cuchara":"0.27"}')`);
 await page.getByLabel('Usuario de prueba').selectOption('2');
 await page.getByLabel('Fecha de la jornada').fill('2026-11-24');
 await page.getByRole('button',{name:'Iniciar jornada de trabajo'}).click();
 await page.getByLabel('Buscar pila por número o frente').fill('101');await page.getByRole('button',{name:'Agregar pila 101'}).click();
 for(const [k,v] of [['paladas','12'],['longitud','6'],['longitud_perforacion','6.5'],['profundidad','6']])await page.getByLabel(`${k} pila 101`,{exact:true}).fill(v);
 await page.getByLabel('Pila terminada').check({force:true});await page.getByRole('button',{name:'Cerrar jornada y consolidar avance'}).click();
 await expect(page.getByRole('button',{name:'Iniciar jornada de trabajo'})).toBeVisible();
 expect((await db.query('select count(*)::int n,sum(cantidad) total from avances_produccion_partidas')).rows[0]).toEqual({n:1,total:'1'});
 await page.getByLabel('Usuario de prueba').selectOption('3');await page.getByRole('button',{name:'Ir a Calidad'}).click();
 await page.getByRole('button',{name:'Topografía',exact:true}).click();
 // The day's grid takes the levels of its piles; nothing has to be opened pile by pile.
 await page.getByLabel('Cota inicial (m) · Pila 101').fill('10');await page.getByLabel('Cota final (m) · Pila 101').fill('4');
 await page.getByRole('button',{name:'Guardar topografía'}).click();
 await expect.poll(async()=>(await db.query("select count(*)::int n from private.specialty_elements where topografia->>'cota_final'='4'")).rows[0].n).toBe(1);
 await db.exec("set test.quality_permissions='obras.calidad.ver,obras.calidad.crear,obras.calidad.revisar,obras.calidad.aprobar'");
 await page.getByLabel('Usuario de prueba').selectOption('4');
 // Project background (plano, mandante) is set once in Configurar and is required to approve.
 await page.getByRole('button',{name:'Configurar',exact:true}).click();
 await page.getByRole('button',{name:'Datos de los protocolos',exact:true}).click();
 await page.getByLabel('Plano / revisión').fill('PL-01');await page.getByLabel('Mandante',{exact:true}).fill('Cliente QA');
 await page.getByRole('button',{name:'Guardar configuración',exact:true}).click();
 await expect(page.getByText('Configuración guardada: antecedentes, áridos y topografía.')).toBeVisible();
 // The day's row offers the next step; its piles come preselected in the side panel.
 await page.getByRole('button',{name:'Jornadas y protocolos',exact:true}).click();
 await page.getByRole('button',{name:/Crear protocolo de ejecución/}).click();
 await expect(page.getByLabel('Jornada del protocolo')).not.toHaveValue('');
 await expect(page.getByText('Pilas del protocolo (1 de 1)')).toBeVisible();
 await page.getByRole('button',{name:'Crear protocolo',exact:true}).click();
 await expect(page.getByText(/Borrador guardado/)).toBeVisible();
 await page.getByRole('button',{name:'Marcar como revisado'}).click();
 await page.getByRole('button',{name:/Aprobar protocolo/}).click();
 await expect(page.getByText('N° 1 · Aprobado')).toBeVisible();
 // The protocol approves existing work; the advance consolidated by the journal is not counted again.
 expect((await db.query('select count(*)::int n from avances_produccion_partidas')).rows[0].n).toBe(1);
 expect(errors).toEqual([]);await page.screenshot({path:test.info().outputPath('protocolos.png'),fullPage:true});
 await db.close();
});
