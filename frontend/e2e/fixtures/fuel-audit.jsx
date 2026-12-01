import React from 'react';
import {createRoot} from 'react-dom/client';
import '../../src/index.css';
import PlatformAudit from '../../src/components/PlatformAudit';
import {supabase} from '../../src/supabaseClient';
const rows=Array.from({length:205},(_,i)=>({id:i,empresa:'A',modulo:i<101?'obras':'combustibles',actor_nombre:i<101?'Otro usuario':'Franco Erices',actor_usuario:i<101?'otro':'ferices',accion:i<101?'creado':'asignar_combustible',descripcion:'Combustible documento '+i,created_at:'2026-11-26T13:58:22Z',resultado:'exitoso',origen:'plataforma',source_id:String(i),metadatos:{anterior:null,nuevo:{centro_gestion_id:64}}}));
window.auditQueries=[];
supabase.from=()=>{
 const filters={};let start=0,end=100,search='';
 const q={select:()=>q,order:()=>q,range:(a,b)=>{start=a;end=b;return q;},eq:(k,v)=>{filters[k]=v;return q;},gte:()=>q,lte:()=>q,
 or:value=>{search=value;return q;},
 then:resolve=>{window.auditQueries.push({search,start,end});const list=rows.filter(r=>Object.entries(filters).every(([k,v])=>r[k]===v)&&(!search|| (search.toLowerCase().includes('ferices')?r.actor_usuario==='ferices':r.actor_nombre==='Franco Erices')));return Promise.resolve(resolve({data:list.slice(start,end+1),error:null}));}};
 return q;
};
createRoot(document.getElementById('root')).render(<PlatformAudit user={{id:1,empresa:'A',rol:'Auditor',_rolePreview:true,permisos:{'admin.auditoria.ver':true}}}/>);
