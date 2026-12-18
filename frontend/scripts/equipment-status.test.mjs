import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
import {machineryCostControl} from '../src/utils/costControl.js';
const sql=new URL('../../supabase/migrations/20261218140000_estado_real_equipos.sql',import.meta.url);
async function setup(){
 const db=new PGlite();
 await db.exec(`create schema private;create schema auth;create role anon;create role authenticated;create role service_role;
 create function auth.uid() returns uuid language sql as $$select '10000000-0000-0000-0000-000000000001'::uuid$$;
 create table permisos(empresa text,clave text);insert into permisos values('A','obras.maquinaria.editar'),('C','maquinaria.inventario.editar');
 create function private.obraxis_permission(text,text) returns boolean language sql as $$select exists(select 1 from public.permisos where empresa=$1 and clave=$2)$$;
 create function private.obraxis_actor_can_access_company(text) returns boolean language sql as $$select $1 in ('A','C')$$;
 create table obras(id bigint primary key,empresa text,nombre text);insert into obras values(1,'A','Obra'),(2,'A','Otra'),(3,'C','Obra C');
 create table inventario_maquinaria(id integer primary key,empresa text,estado_equipo text,unique(id,empresa));
 insert into inventario_maquinaria values(7,'A','Operativo'),(8,'A',null),(9,'C','Operativo'),(10,'A','Operativo');
 create table maquinaria_periodos_costo(id bigint primary key,empresa text,equipo_id integer,obra_id bigint,desde date,hasta date,tarifa numeric,asignacion_id bigint);
 insert into maquinaria_periodos_costo values(1,'A',7,1,'2025-10-01',null,100,1),(2,'A',10,1,'2025-10-01',null,100,2),(3,'A',10,2,'2025-10-01',null,100,3),(4,'C',9,3,'2025-10-01',null,100,4);
 create table maquinaria_uso_diario(id bigint,empresa text,equipo_id text,fecha date);insert into maquinaria_uso_diario values(1,'A','7','2025-10-09');
 create table maquinaria_decisiones_costo(empresa text not null,equipo_id integer not null,fecha date not null,obra_id bigint not null,periodo_id bigint,
  tipo text not null check(tipo in ('confirmar','no_uso','retiro','restablecer')),monto numeric,motivo text not null,actualizado_por uuid,actualizado_at timestamptz default now(),
  primary key(empresa,equipo_id,fecha),check(tipo<>'retiro' or periodo_id is not null));
 insert into maquinaria_decisiones_costo values('A',7,'2025-10-03',1,1,'confirmar',100,'Confirmado');`);
 await db.exec(await readFile(sql,'utf8'));
 return db;
}
const charges=async db=>machineryCostControl({periods:(await db.query("select id,equipo_id,obra_id,desde::text,hasta::text,tarifa::float8 tarifa,asignacion_id from maquinaria_periodos_costo where equipo_id=7")).rows,
 decisions:(await db.query("select equipo_id,obra_id,periodo_id,fecha::text,tipo,monto::float8 monto from maquinaria_decisiones_costo")).rows,
 reports:[{id:1,equipo_id:7,fecha:'2025-10-09',obra_nombre:'Obra',cargo_obra_id:1,tarifa_diaria_aplicada:100}],end:'2025-10-17',cutoff:'2025-10-17',obraId:1,obraName:'Obra'}).map(r=>r.fecha).sort();
const call=(db,args)=>db.query(`select public.cambiar_estado_equipo(${args}) r`).then(r=>r.rows[0].r);

test('state change is informative unless the user suspends the charge',async()=>{
 const db=await setup();try{
 await assert.rejects(call(db,"'B',7,'Fuera de Servicio','2025-10-06','Falla hidráulica',1,false"),/Sin permiso/);
 await assert.rejects(call(db,"'A',7,'Roto','2025-10-06','Falla hidráulica',1,false"),/inválido/);
 await assert.rejects(call(db,"'A',7,'Fuera de Servicio','2999-01-01','Falla hidráulica',1,false"),/futura/);
 await assert.rejects(call(db,"'A',7,'Fuera de Servicio','2025-10-06','no',1,false"),/motivo/);
 await assert.rejects(call(db,"'A',7,'Operativo','2025-10-06','',1,false"),/ya está/);
 await assert.rejects(call(db,"'A',7,'En Mantención','2025-10-06','Mantención programada',1,true"),/solo se puede suspender/);
 await assert.rejects(call(db,"'A',9,'Fuera de Servicio','2025-10-06','Equipo de otra empresa',null,false"),/no disponible/);
 const before=await charges(db);
 assert.deepEqual(await call(db,"'A',7,'En Mantención','2025-10-06','Mantención programada',1,false"),{estado:'En Mantención',desde:'2025-10-06',cobro_suspendido:false,cobro_reanudado:false});
 assert.equal((await db.query('select count(*)::int n from maquinaria_decisiones_costo')).rows[0].n,1);
 assert.deepEqual(await charges(db),before);
 assert.equal((await db.query('select estado_equipo e from inventario_maquinaria where id=7')).rows[0].e,'En Mantención');
 await assert.rejects(call(db,"'A',7,'Operativo','2025-10-01','',1,false"),/anterior al último cambio/);
 await call(db,"'A',7,'Operativo','2025-10-06','',1,false");
 assert.equal((await db.query("select motivo m,estado_anterior a from maquinaria_estados_historial order by id desc limit 1")).rows[0].m,'Vuelve a operación');
 assert.deepEqual(await charges(db),before);
 }finally{await db.close();}
});

test('suspension freezes only the out-of-service working days and resumes on return',async()=>{
 const db=await setup();try{
 const before=await charges(db);
 assert.ok(['2025-10-06','2025-10-07','2025-10-08','2025-10-09','2025-10-10','2025-10-13','2025-10-14'].every(d=>before.includes(d)));
 await assert.rejects(call(db,"'A',7,'Fuera de Servicio','2025-10-03','Falla hidráulica',1,true"),/costo confirmado/);
 await assert.rejects(call(db,"'A',7,'Fuera de Servicio','2025-10-06','Falla hidráulica',2,true"),/asignación vigente/);
 await assert.rejects(call(db,"'A',10,'Fuera de Servicio','2025-10-06','Falla hidráulica',null,true"),/más de una asignación/);
 assert.equal((await db.query('select count(*)::int n from maquinaria_estados_historial')).rows[0].n,0);
 const r=await call(db,"'A',7,'Fuera de Servicio','2025-10-06','Falla hidráulica',1,true");
 assert.equal(r.cobro_suspendido,true);
 // Mientras está fuera de servicio no hay cargo automático; el reporte de uso del día 9 conserva el suyo.
 assert.deepEqual((await charges(db)).filter(d=>d>='2025-10-06'),['2025-10-09']);
 const back=await call(db,"'A',7,'Operativo','2025-10-14','Reparado',1,false");
 assert.equal(back.cobro_reanudado,true);
 const after=await charges(db);
 assert.deepEqual(before.filter(d=>!after.includes(d)),['2025-10-06','2025-10-07','2025-10-08','2025-10-10','2025-10-13']);
 assert.deepEqual((await db.query("select fecha::text f,tipo t from maquinaria_decisiones_costo where fecha>='2025-10-06' order by fecha")).rows.map(x=>`${x.f}:${x.t}`),
  ['2025-10-06:no_uso','2025-10-07:no_uso','2025-10-08:no_uso','2025-10-10:no_uso','2025-10-13:no_uso']);
 assert.equal((await db.query("select cobro_reanudado_desde::text d from maquinaria_estados_historial where cobro_suspendido")).rows[0].d,'2025-10-14');
 assert.equal((await db.query("select tipo t from maquinaria_decisiones_costo where fecha='2025-10-03'")).rows[0].t,'confirmar');
 // Suspender un sábado y volver el mismo día no deja el retiro activo.
 await call(db,"'A',7,'Fuera de Servicio','2025-10-18','Falla en fin de semana',1,true");
 await call(db,"'A',7,'Operativo','2025-10-18','',1,false");
 assert.equal((await db.query("select tipo t from maquinaria_decisiones_costo where fecha='2025-10-18'")).rows[0].t,'restablecer');
 // Con permiso de inventario se cambia el estado, pero no se puede suspender el cobro en obra.
 await assert.rejects(call(db,"'C',9,'Fuera de Servicio','2025-10-06','Falla hidráulica',3,true"),/suspender cobros/);
 await call(db,"'C',9,'Fuera de Servicio','2025-10-06','Falla hidráulica',3,false");
 }finally{await db.close();}
});
