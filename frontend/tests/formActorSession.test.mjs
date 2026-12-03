import assert from 'node:assert/strict';
import {resolveFormActor} from '../../supabase/functions/_shared/formActor.ts';
let allowed=true,company=true;
const db={auth:{getUser:async()=>({data:{user:{id:'session'}}})},from:table=>{
const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:table==='roles'?{permisos:{}}:company?{id:1,nombre:'Usuario sesión',rol:'Operador',permisos:{'formularios.formularios.crear':allowed,'prevencion.registros.crear':allowed}}:null})};return q;
},rpc:()=>{throw new Error('Session must not use caller RUT');}};
const req=new Request('https://test',{headers:{authorization:'Bearer session'}});
assert.equal((await resolveFormActor(db,req,'TEST',{rut:'11111111-1'})).nombre,'Usuario sesión');
allowed=false;await assert.rejects(()=>resolveFormActor(db,req,'TEST',{}),/rol no permite/);
allowed=true;company=false;await assert.rejects(()=>resolveFormActor(db,req,'TEST',{}),/empresa/);
console.log('PASS session identity, permission denial and cross-company denial');
