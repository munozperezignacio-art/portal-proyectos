import React,{useState,useEffect} from 'react';
import {Text,Button,Pressable} from 'react-native';
import {Screen,Card,Segments} from '@/components/ui';
import EnexHistory from '@/components/EnexHistory';
import {useAuth} from '@/auth/AuthProvider';
import {supabase} from '@/lib/supabase';
import {useTheme} from '@/theme/ThemeProvider';
type Row={id:string,vehicle:string,portal:string,date:string,document:string,amount:number,station?:string|null,station_commune?:string|null};
type Center={id:number,name:string,code:string};
export default function Combustibles(){const {profile}=useAuth();return <Fuel key={profile?.empresa+':'+profile?.usuario} company={profile?.empresa}/>}
function Fuel({company}:{company?:string}){
 const [tab,setTab]=useState('pending'),[saving,setSaving]=useState(false);const {colors}=useTheme();
 return <Screen><Text style={{fontSize:22,fontWeight:'700',color:colors.ink}}>Combustibles</Text><Segments value={tab} options={[{key:'pending',label:'Pendientes'},{key:'history',label:'Realizadas'}]} onChange={value=>{if(!saving)setTab(value)}}/>{tab==='history'&&company?<EnexHistory company={company}/>:<Pending company={company} onBusy={setSaving}/>}</Screen>;
}
function Pending({company,onBusy}:{company?:string;onBusy:(busy:boolean)=>void}){
 const {colors}=useTheme();const [data,setData]=useState<{rows:Row[],centers:Center[]}|null>(null),[msg,setMsg]=useState(''),[edit,setEdit]=useState(''),[center,setCenter]=useState<number|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;if(company)supabase.rpc('enex_my_pending',{p_company:company}).then(({data,error})=>{if(live){if(error)setMsg('No se pudieron cargar tus movimientos.');else setData(data);}});return()=>{live=false}},[company]);
 async function save(){if(!center||busy)return;setBusy(true);onBusy(true);try{const {error}=await supabase.rpc('enex_charge_center',{p_company:company,p_id:edit,p_center:center});if(error)throw error;setData(d=>d&&({...d,rows:d.rows.filter(r=>r.id!==edit)}));setEdit('');setMsg('Asignación guardada.')}catch{setMsg('No se confirmó la asignación. Vuelve a abrir Combustibles para revisar.')}finally{setBusy(false);onBusy(false)}}
 return <><Text style={{color:colors.ink}}>{msg||(!data?'Cargando…':data.rows.length?'Mis cargas pendientes':'No tienes cargas pendientes.')}</Text>{data?.rows.map(r=><Card key={r.id}><Text style={{color:colors.ink,fontWeight:'700'}}>{r.vehicle} · {r.portal}</Text><Text style={{color:colors.ink}}>{r.date} · GD {r.document||'pendiente'} · ${Number(r.amount).toLocaleString('es-CL')}</Text><Text style={{color:colors.ink}}>Estación: {r.station||'Sin información'}{r.station_commune?' · '+r.station_commune:''}</Text>{edit===r.id?<>{data.centers.map(c=><Button key={c.id} disabled={busy} title={(center===c.id?'✓ ':'')+c.code+' · '+c.name} onPress={()=>setCenter(c.id)}/>)}<Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!center}} disabled={busy||!center} onPress={save} style={({pressed})=>({minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:colors.success,backgroundColor:colors.success,opacity:busy||!center?0.5:pressed?0.8:1})}><Text style={{fontWeight:'700',color:colors.white}}>Guardar asignación</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{disabled:busy}} disabled={busy} onPress={()=>setEdit('')} style={({pressed})=>({minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:colors.muted,backgroundColor:colors.surface,opacity:busy?0.5:pressed?0.8:1})}><Text style={{fontWeight:'700',color:colors.ink}}>Cancelar</Text></Pressable></>:<Button disabled={busy} title="Asignar centro" onPress={()=>{setEdit(r.id);setCenter(null)}}/>}</Card>)}</>
}
