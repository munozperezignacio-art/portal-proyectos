import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
const sql=name=>readFileSync(new URL(`../../supabase/migrations/${name}`,import.meta.url),'utf8');
const uid='00000000-0000-0000-0000-000000000001';
async function database(){
 const db=new PGlite();
 await db.exec(`
 create role authenticated; create role service_role; create role anon; create schema auth;create schema private;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create function private.enex_allowed(text,text) returns boolean language sql as $$select true$$;
 create table public.enex_movements(id uuid primary key default gen_random_uuid(),empresa text not null,portal text not null,
  document text not null,occurred_local timestamp not null,vehicle text not null,kind text not null,liters_milli bigint not null,
  amount_signed bigint not null,actor uuid default auth.uid(),
  import_source text not null default 'authenticated_ui' constraint enex_movements_import_source_check check(import_source in ('authenticated_ui','authorized_admin_import')),
  unique(empresa,portal,document),unique(empresa,id));
 create table public.enex_automation_runs(id uuid,evidence jsonb,payload jsonb,new_ids uuid[],repeated int,status text);
 create table public.enex_import_receipts(empresa text,actor uuid,received int,inserted int,repeated int,import_source text);
 create table public.usuarios(empresa text,correo text,auth_user_id uuid);
 create table public.facturacion_centros_gestion(id int,nombre text,codigo text,empresa text,activo bool);
 create table private.enex_pending_owned(id uuid,vehicle text,portal text,document text,occurred_local timestamp,amount_signed bigint,empresa text,owner_id uuid);
 `);
 await db.exec(sql('20261117180000_enex_stations.sql'));
 await db.exec(sql('20261224121057_enex_email_alerts.sql'));
 await db.query('insert into usuarios values ($1,$2,$3)',['EMINSG','imunozp@eminsg.cl',uid]);
 await db.query("select set_config('test.uid',$1,false)",[uid]);
 return db;
}
const now=new Date(Date.now()-3*3600e3);
const day=now.toISOString().slice(0,10);
const alert={portal:'transporte',occurred_local:`${day} 10:56:00`,vehicle:'*1905*',kind:'Carga',liters_milli:70016,amount_signed:-104114,station:'Ruta 5 Sur, km 614,4',station_commune:'Victoria'};
const portalRow={...alert,document:'44082445',occurred_local:`${day} 10:56:12`,station:'Ruta 5 Sur, km 614,4 (portal)'};
const evidence={company:'EMIN SISTEMAS GEOTECNICOS S.A.',portal:'transporte',from:day,through:day,all_pages_checked:true};
const viaAlert=(db,id,row=alert,extra={odometer:1917})=>db.query('select public.enex_import_email_alert($1,$2::jsonb,$3::jsonb) r',[id,JSON.stringify(row),JSON.stringify(extra)]).then(r=>r.rows[0].r);
const viaServer=(db,run,rows)=>db.query('select public.enex_import_server($1,$2::jsonb,$3::jsonb) r',[run,JSON.stringify(rows),JSON.stringify(evidence)]).then(r=>r.rows[0].r);
const count=db=>db.query('select count(*)::int n from enex_movements').then(r=>r.rows[0].n);

test('el aviso crea un movimiento sin guía y los reenvíos no duplican',async()=>{
 const db=await database();
 const first=await viaAlert(db,'mail-1');
 assert.equal(first.status,'imported');
 assert.equal((await viaAlert(db,'mail-1')).repeated,true);           // mismo correo entregado dos veces
 assert.equal((await viaAlert(db,'mail-2')).status,'duplicate');      // mismo aviso reenviado como otro correo
 assert.equal(await count(db),1);
 const m=(await db.query('select document,import_source,actor from enex_movements')).rows[0];
 assert.deepEqual([m.document,m.import_source,m.actor],[null,'email_alert',uid]);
 await db.close();
});
test('el portal completa la guía del aviso en vez de sumar otra carga',async()=>{
 const db=await database();
 const {movement_id}=await viaAlert(db,'mail-1');
 const run=await viaServer(db,'00000000-0000-0000-0000-0000000000a1',[portalRow]);
 assert.equal(run.new_ids.length,0);assert.equal(run.repeated,1);assert.equal(run.status,'no_new');
 const m=(await db.query('select id,document,to_char(occurred_local,$1) t,station,import_source from enex_movements',['HH24:MI:SS'])).rows;
 assert.equal(m.length,1);
 assert.deepEqual([m[0].id,m[0].document,m[0].t,m[0].station,m[0].import_source],[movement_id,'44082445','10:56:12','Ruta 5 Sur, km 614,4 (portal)','email_alert']);
 assert.notEqual((await db.query('select confirmed_at from enex_email_alerts')).rows[0].confirmed_at,null);
 // Una segunda lectura del portal lo ve como repetido normal.
 assert.equal((await viaServer(db,'00000000-0000-0000-0000-0000000000a2',[portalRow])).repeated,1);
 // La importación manual desde la pantalla también une.
 const other={...alert,vehicle:'KBKF30',portal:'empresa'};
 await viaAlert(db,'mail-3',other);
 const ui=await db.query('select public.import_enex_movements($1,$2::jsonb) r',['EMINSG',JSON.stringify([{...other,document:'555',occurred_local:`${day} 10:56:40`}])]);
 assert.deepEqual(ui.rows[0].r,{inserted:0,repeated:1,received:1});
 assert.equal(await count(db),2);
 await db.close();
});
test('si el portal llegó primero, el aviso posterior no crea nada',async()=>{
 const db=await database();
 await viaServer(db,'00000000-0000-0000-0000-0000000000b1',[portalRow]);
 assert.equal((await viaAlert(db,'mail-9')).status,'duplicate');
 assert.equal(await count(db),1);
 await db.close();
});
test('cargas distintas del mismo vehículo no se confunden',async()=>{
 const db=await database();
 await viaAlert(db,'m1');
 assert.equal((await viaAlert(db,'m2',{...alert,occurred_local:`${day} 10:57:00`})).status,'imported');
 assert.equal((await viaAlert(db,'m3',{...alert,liters_milli:70017})).status,'imported');
 // Una carga del portal que no calza con ningún aviso entra como nueva.
 const run=await viaServer(db,'00000000-0000-0000-0000-0000000000c1',[{...portalRow,document:'1',amount_signed:-1}]);
 assert.equal(run.new_ids.length,1);assert.equal(await count(db),4);
 await db.close();
});
test('rechaza avisos mal formados, fuera de fecha o de clientes',async()=>{
 const db=await database();
 await assert.rejects(viaAlert(db,'x1',{...alert,document:'123'}),/Invalid alert/);
 await assert.rejects(viaAlert(db,'x2',{...alert,occurred_local:`${day} 10:56:12`}),/Invalid alert/);
 await assert.rejects(viaAlert(db,'x3',{...alert,amount_signed:104114}),/Invalid alert/);
 await assert.rejects(viaAlert(db,'x4',{...alert,occurred_local:'2020-01-01 10:00:00'}),/out of window/);
 await assert.rejects(db.query("insert into enex_movements(empresa,portal,document,occurred_local,vehicle,kind,liters_milli,amount_signed) values('EMINSG','empresa',null,now(),'X','Carga',1,-1)"),/enex_movements_document_required/);
 await db.exec('grant usage on schema private to authenticated; set role authenticated');
 await assert.rejects(viaAlert(db,'x5'),/permission denied|Server only/);
 await assert.rejects(db.query('select * from enex_email_alerts'),/permission denied/);
 await db.exec('reset role');
 assert.equal(await count(db),0);
 await db.close();
});
