import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
// Company-wide specialty settings: anyone of the company reads them, only who manages the company writes them.
test('specialty defaults are read by the company and written only by its administrators',async()=>{
 const db=new PGlite();
 try{
 await db.exec(`create schema private;create schema auth;create role anon;create role authenticated;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function private.obraxis_actor_can_access_company(text) returns boolean language sql as $$select $1=current_setting('test.company',true)$$;
 create function private.obraxis_actor_can_manage_company(text) returns boolean language sql as $$select $1=current_setting('test.company',true) and current_setting('test.admin',true)='yes'$$;
 grant usage on schema private,auth to authenticated;grant execute on all functions in schema private,auth to authenticated;`);
 const sql=await readFile(new URL('../../supabase/schema/quality-specialty-defaults.sql',import.meta.url),'utf8');
 await db.exec(sql);await db.exec(sql); // idempotent
 assert.equal(sql,await readFile(new URL('../../supabase/migrations/20261229211643_calidad_especialidades_config.sql',import.meta.url),'utf8'));
 const as=async(company,admin,fn)=>{await db.exec(`set test.uid='00000000-0000-4000-8000-000000000001';set test.company='${company}';set test.admin='${admin?'yes':'no'}';set role authenticated`);try{return await fn();}finally{await db.exec('reset role');}};
 const save=(company,datos)=>db.query(`insert into public.calidad_especialidades_config(empresa,especialidad,datos) values($1,'pilas_grava',$2) on conflict(empresa,especialidad) do update set datos=excluded.datos`,[company,JSON.stringify(datos)]);
 const read=()=>db.query('select empresa,datos from public.calidad_especialidades_config order by empresa').then(r=>r.rows);
 await assert.rejects(as('A',false,()=>save('A',{factor_compactacion:1.3})),/row-level security/);
 await as('A',true,()=>save('A',{factor_compactacion:1.3,tolerancia_inferior:10,tolerancia_superior:10}));
 await assert.rejects(as('A',true,()=>save('B',{factor_compactacion:2})),/row-level security/);
 await as('B',true,()=>save('B',{factor_compactacion:1.1}));
 await as('A',true,()=>save('A',{factor_compactacion:1.4,tolerancia_inferior:5,tolerancia_superior:15}));
 assert.deepEqual(await as('A',false,read),[{empresa:'A',datos:{factor_compactacion:1.4,tolerancia_inferior:5,tolerancia_superior:15}}]);
 assert.deepEqual((await as('B',false,read)).map(r=>r.empresa),['B']);
 await assert.rejects(as('A',false,()=>save('A',{factor_compactacion:9})),/row-level security/);
 await assert.rejects(as('A',true,()=>db.query(`insert into public.calidad_especialidades_config(empresa,especialidad,datos) values('A','otra','[]')`)),/check constraint/);
 await assert.rejects(as('A',true,()=>db.query(`delete from public.calidad_especialidades_config`)),/permission denied/);
 await db.exec('set role anon');await assert.rejects(read(),/permission denied/);await db.exec('reset role');
 }finally{await db.close();}
});
