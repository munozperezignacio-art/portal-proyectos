import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../../src/index.css';
import MachineryCostControl from '../../src/components/MachineryCostControl';
import {supabase} from '../../src/supabaseClient';
window.saves=[];
supabase.rpc=async(name,args)=>{(window.rpcCalls||=[]).push({name,args});return {data:{},error:null};};
supabase.from=()=>{const q=new Proxy({},{get:(_,key)=>key==='then'?resolve=>Promise.resolve(resolve({data:[],error:null})):key==='upsert'?async data=>{window.saves.push(data);return {error:window.failSave?{message:'No se pudo guardar'}:null};}:()=>q});return q;};
function Fixture(){
 const [shared,setShared]=useState(location.search.includes('muchos')?Array.from({length:32},(_,i)=>({equipo_id:70,obra_id:98,fecha:`2026-11-${String(i%30+1).padStart(2,'0')}`.replace('2026-11',i<30?'2026-11':'2026-12'),equipo_tipo:'Broca',equipo_patente:'BRG-03',monto_candidato:32292})):location.search.includes('compartido')?[...['2026-11-18','2026-11-19','2026-11-20'].map(fecha=>({equipo_id:65,obra_id:98,fecha,equipo_patente:'EXC-65',monto_candidato:120000,opciones:[{obra_id:'98',periodo_id:1,monto:120000},{obra_id:'12',periodo_id:9,monto:100000}]})),{equipo_id:70,obra_id:98,fecha:'2026-11-20',equipo_tipo:'Broca',equipo_patente:'BRG-03',monto_candidato:32292}]:[]);
 const [decisions,setDecisions]=useState([65,66,67,68,69,150].map(equipo_id=>({equipo_id,obra_id:98,fecha:'2026-11-27',tipo:'no_uso',motivo:'No realiza trabajos ese dia'})));
 return <MachineryCostControl approved={location.search.includes('aprobado')?[{id:70,desde:'2026-11-01',hasta:'2026-11-30',antes:1500000,despues:850000,quitados:3,agregados:1}]:[]} works={[{id:12,nombre:'Hospital Coronel'}]} sharedDays={shared} rows={[]} periods={[{id:1,equipo_id:65,obra_id:98,desde:'2026-11-01',hasta:null,equipo_tipo:'Excavadora',equipo_patente:'EXC-65'}]} decisions={decisions} obra={{id:98,nombre:'Mercado Talcahuano',empresa:'EMINSG'}} company="EMINSG" canEdit={!location.search.includes('readonly')} onSaved={async()=>{const last=[window.saves.at(-1)].flat();setShared(items=>items.filter(r=>!last.some(d=>d?.tipo==='confirmar'&&d.equipo_id===r.equipo_id&&d.fecha===r.fecha)));setDecisions(items=>items.filter(d=>d.equipo_id!==window.saves.at(-1)?.equipo_id));}}/>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
