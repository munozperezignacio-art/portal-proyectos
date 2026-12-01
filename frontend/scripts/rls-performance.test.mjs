import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const policies=JSON.parse(await readFile(new URL('../../supabase/tests/fixtures/rls-performance-before.json',import.meta.url),'utf8'));
const migrationName=(await readdir(new URL('../../supabase/migrations/',import.meta.url))).find(name=>name.endsWith('_optimize_rls_policy_evaluation.sql'));
const migration=await readFile(new URL(`../../supabase/migrations/${migrationName}`,import.meta.url),'utf8');
const quote=value=>'"'+value.replaceAll('"','""')+'"';
const tables=[...new Set(policies.map(p=>p.tablename))];
const identities=['10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000003'];

async function fixture(){
  const db=new PGlite();
  await db.exec(`create role authenticated; create role anon; create schema auth; create schema private;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function private.obraxis_actor_can_access_company(company text) returns boolean language sql stable as $$select company=current_setting('test.company',true) and auth.uid() is not null$$;
    create function private.obraxis_actor_can_manage_company(company text) returns boolean language sql stable as $$select private.obraxis_actor_can_access_company(company) and current_setting('test.manage',true)='yes'$$;
    create function private.usuario_puede_empresa(company text) returns boolean language sql stable as $$select private.obraxis_actor_can_access_company(company)$$;
    create function private.enex_allowed(company text, action text) returns boolean language sql stable as $$select private.obraxis_actor_can_access_company(company) and (action='ver' or current_setting('test.manage',true)='yes')$$;
    create function private.obraxis_permission(company text, permission text) returns boolean language sql stable as $$select private.obraxis_actor_can_access_company(company) and (permission like '%.ver' or current_setting('test.manage',true)='yes')$$;
    grant usage on schema auth,private to authenticated,anon;
    grant execute on all functions in schema auth,private to authenticated,anon;
    create table usuarios(auth_user_id uuid,empresa text);
    create table inventario_maquinaria(id text,empresa text);
    create table mandante_contratos(id text,empresa_mandante text,empresa_obraxis_vinculada text);
    create table contratos_colaborativos(id text,estado text,empresa_contratista text,empresa_colaboradora text);
    grant select on usuarios,inventario_maquinaria,mandante_contratos,contratos_colaborativos to authenticated,anon;
  `);
  for(const [i,company] of ['A','B','Obraxis'].entries()){
    await db.query('insert into usuarios values ($1,$2)',[identities[i],company]);
    await db.query('insert into inventario_maquinaria values ($1,$2)',[String(i+1),company]);
    await db.query('insert into mandante_contratos values ($1,$2,$3)',[String(i+1),company,i===0?'B':null]);
    await db.query('insert into contratos_colaborativos values ($1,$2,$3,$4)',[String(i+1),i===2?'Inactivo':'Activo',company,i===0?'B':'A']);
  }
  for(const table of tables){
    await db.exec(`create table ${quote(table)}(id text primary key,empresa text,actor uuid,owner_id uuid,created_by uuid,publico_qr boolean,equipo_id text,contrato_id text,empresa_mandante text,contrato_colaborativo_id text,portal text,vehicle text,marker text);
      alter table ${quote(table)} enable row level security;
      grant select,insert,update,delete on ${quote(table)} to authenticated,anon;`);
    for(const [i,company] of ['A','B','Obraxis'].entries())await db.query(`insert into ${quote(table)} values ($1,$2,$3,$3,$3,$4,$1,$1,$2,$1,'test','car','original')`,[String(i+1),company,identities[i],i===2]);
  }
  for(const p of policies)await db.exec(`create policy ${quote(p.policyname)} on public.${quote(p.tablename)} as ${p.permissive} for ${p.cmd} to authenticated ${p.qual?`using (${p.qual})`:''} ${p.with_check?`with check (${p.with_check})`:''};`);
  return db;
}

async function behavior(db){
  const results=[];
  for(const role of ['authenticated','anon'])for(const [uid,company,manage] of [
    [identities[0],'A','yes'],[identities[0],'A','no'],[identities[1],'B','yes'],[identities[1],'B','no'],[identities[2],'Obraxis','yes'],['','','no'],
  ]){
    await db.exec('begin');
    await db.query("select set_config('test.uid',$1,true),set_config('test.company',$2,true),set_config('test.manage',$3,true)",[uid,company,manage]);
    await db.exec(`set local role ${role}`);
    for(const table of tables){
      results.push((await db.query(`select id from ${quote(table)} order by id`)).rows);
      for(const id of ['1','2','3']){
        for(const query of [
          `update ${quote(table)} set marker='changed' where id=$1 returning id`,
          `update ${quote(table)} set empresa='B',actor='${identities[1]}' where id=$1 returning id`,
          `delete from ${quote(table)} where id=$1 returning id`,
        ]){
          await db.exec('savepoint operation');
          try{const r=await db.query(query,[id]);results.push({rows:r.rows,affected:r.affectedRows});}
          catch(error){results.push({error:error.code});}
          await db.exec('rollback to savepoint operation;release savepoint operation');
        }
      }
      for(const [i,target] of ['A','B','Obraxis'].entries())for(const actor of [uid||null,identities[1]]){
        await db.exec('savepoint operation');
        try{
          await db.query(`insert into ${quote(table)} values ('new',$1,$2,$2,$2,false,$3,$3,$1,$3,'test','car','new')`,[target,actor,String(i+1)]);
          results.push({insert:true});
        }catch(error){results.push({error:error.code});}
        await db.exec('rollback to savepoint operation;release savepoint operation');
      }
    }
    await db.exec('rollback');
  }
  return results;
}

test('RLS optimization preserves reads and writes for managers, readers, other companies, missing identity and anon',async()=>{
  const db=await fixture();
  try{
    const before=await behavior(db);
    await db.exec(migration);
    const after=await behavior(db);
    assert.deepEqual(after,before);
    assert.equal(before.length,3072);
    const overlaps=await db.query(`select tablename from pg_policies where schemaname='public' and cmd in ('ALL','SELECT') group by tablename having count(*)>1`);
    assert.deepEqual(overlaps.rows,[]);
    // The authenticated user is computed once, independently of the number of rows.
    const plan=await db.query("explain (format json) select * from enex_assignments where actor=(select auth.uid())");
    assert.match(JSON.stringify(plan.rows),/InitPlan/);
  }finally{await db.close();}
});

test('migration refuses changed policies and rolls back without partial changes',async()=>{
  const db=await fixture();
  try{
    await db.exec('alter policy enex_insert on enex_movements with check (false)');
    const before=(await db.query("select * from pg_policies where schemaname='public' order by tablename,policyname")).rows;
    await assert.rejects(db.exec(migration),/Policy definitions changed/);
    await db.exec('rollback');
    assert.deepEqual((await db.query("select * from pg_policies where schemaname='public' order by tablename,policyname")).rows,before);
  }finally{await db.close();}
});
