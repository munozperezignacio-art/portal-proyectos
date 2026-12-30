import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../../src/index.css';
import MachineryCostControl from '../../src/components/MachineryCostControl';
import {supabase} from '../../src/supabaseClient';
window.saves=[];
supabase.rpc=async(name,args)=>{(window.rpcCalls||=[]).push({name,args});return {data:{},error:null};};
supabase.from=()=>{const q=new Proxy({},{get:(_,key)=>key==='then'?resolve=>Promise.resolve(resolve({data:[],error:null})):key==='upsert'?async data=>{window.saves.push(data);return {error:window.failSave?{message:'No se pudo guardar'}:null};}:()=>q});return q;};
function Fixture(){
 const [decisions,setDecisions]=useState([65,66,67,68,69,150].map(equipo_id=>({equipo_id,obra_id:98,fecha:'2026-11-27',tipo:'no_uso',motivo:'No realiza trabajos ese dia'})));
 return <MachineryCostControl sharedDays={location.search.includes('compartido')?[{equipo_id:65,obra_id:98,fecha:'2026-11-20',equipo_patente:'EXC-65',monto_candidato:120000}]:[]} rows={[]} periods={[{id:1,equipo_id:65,obra_id:98,desde:'2026-11-01',hasta:null,equipo_tipo:'Excavadora',equipo_patente:'EXC-65'}]} decisions={decisions} obra={{id:98,nombre:'Mercado Talcahuano',empresa:'EMINSG'}} company="EMINSG" canEdit={!location.search.includes('readonly')} onSaved={async()=>setDecisions(items=>items.filter(d=>d.equipo_id!==window.saves.at(-1)?.equipo_id))}/>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
