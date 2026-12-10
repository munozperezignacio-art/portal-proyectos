import React,{useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Card} from '@/components/ui';
import {DateField} from '@/components/DateField';
import {supabase} from '@/lib/supabase';
import {useTheme} from '@/theme/ThemeProvider';

type Row={id:string;vehicle:string;document:string;date:string;portal:string;liters_milli:number;amount:number;assigned_at:string;center_code:string|null;center_name:string|null;work_name:string|null;station:string|null;station_commune:string|null;note:string|null;is_current:boolean};
type History={rows:Row[];total:number;has_more:boolean};
export default function EnexHistory({company}:{company:string}){
 const {colors}=useTheme();
 const [dates,setDates]=useState({from:'',through:''});
 const [query,setQuery]=useState({from:'',through:'',page:0,revision:0});
 const [data,setData]=useState<History|null>(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;setData(null);setError('');
  void(async()=>{try{
   const {data:result,error:failure}=await supabase.rpc('enex_my_history',{p_company:company,p_from:query.from||null,p_through:query.through||null,p_page:query.page});
   if(failure||!Array.isArray(result?.rows))throw failure||Error();
   if(live)setData(result);
  }catch{if(live)setError('No se pudo consultar tu historial. Pulsa Actualizar historial para reintentar.');}})();
  return()=>{live=false};
 },[company,query]);
 const actionStyle={minHeight:46,padding:12,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,justifyContent:'center' as const};
 return <>
  <Text accessibilityRole="header" style={{color:colors.ink,fontSize:19,fontWeight:'700'}}>Mis asignaciones realizadas</Text>
  <Text style={{color:colors.muted}}>Última asignación que tú realizaste para cada carga. Solo consulta, sin modificar cargos.</Text>
  <Card>
   <Text style={{color:colors.ink}}>Carga desde</Text><DateField label="Carga desde" value={dates.from} onChange={from=>setDates(d=>({...d,from}))}/>
   <Text style={{color:colors.ink}}>Carga hasta</Text><DateField label="Carga hasta" value={dates.through} onChange={through=>setDates(d=>({...d,through}))}/>
   <Pressable accessibilityRole="button" style={actionStyle} onPress={()=>{if(dates.from&&dates.through&&dates.from>dates.through){setError('La fecha desde no puede ser posterior a hasta.');return;}setQuery({...dates,page:0,revision:query.revision+1});}}><Text style={{color:colors.blue,fontWeight:'700'}}>Aplicar fechas</Text></Pressable>
   <Pressable accessibilityRole="button" style={actionStyle} onPress={()=>{setDates({from:'',through:''});setQuery({from:'',through:'',page:0,revision:query.revision+1});}}><Text style={{color:colors.blue,fontWeight:'700'}}>Ver todas</Text></Pressable>
   <Pressable accessibilityRole="button" style={actionStyle} onPress={()=>setQuery(q=>({...q,revision:q.revision+1}))}><Text style={{color:colors.blue,fontWeight:'700'}}>Actualizar historial</Text></Pressable>
  </Card>
  {error?<Text accessibilityRole="alert" style={{color:colors.danger}}>{error}</Text>:!data?<Text style={{color:colors.muted}}>Cargando historial…</Text>:<>
   <Text accessibilityLiveRegion="polite" style={{color:colors.ink}}>{data.total===0?'No tienes asignaciones realizadas en este período.':`${data.total} cargas asignadas · Página ${query.page+1}`}</Text>
   {data.rows.map(r=><Card key={r.id}>
    <Text style={{color:colors.ink,fontWeight:'700'}}>{r.vehicle} · Documento {r.document}</Text>
    <Text style={{color:colors.ink}}>{r.date.replace('T',' ')} · {r.portal} · {(Number(r.liters_milli)/1000).toLocaleString('es-CL',{maximumFractionDigits:3})} litros · ${Number(r.amount).toLocaleString('es-CL')}</Text>
    <Text style={{color:colors.ink}}>Centro de gestión: {r.center_name?[r.center_code,r.center_name].filter(Boolean).join(' · '):'Sin centro registrado'}{r.work_name?` · Obra: ${r.work_name}`:''}</Text>
    {r.station?<Text style={{color:colors.muted}}>Estación: {r.station}{r.station_commune?` · ${r.station_commune}`:''}</Text>:null}
    <Text style={{color:colors.muted}}>Asignada el {new Date(r.assigned_at).toLocaleString('es-CL',{timeZone:'America/Santiago'})}</Text>
    {r.note?<Text style={{color:colors.ink}}>Observación: {r.note}</Text>:null}
    {!r.is_current?<Text style={{color:colors.muted}}>Modificada posteriormente. Aquí se muestra la asignación que tú realizaste.</Text>:null}
   </Card>)}
   <View style={{flexDirection:'row',gap:12}}>
    <Pressable accessibilityRole="button" accessibilityState={{disabled:query.page===0}} disabled={query.page===0} style={[actionStyle,{flex:1,opacity:query.page===0?0.5:1}]} onPress={()=>setQuery(q=>({...q,page:q.page-1}))}><Text style={{color:colors.blue}}>Anterior</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{disabled:!data.has_more}} disabled={!data.has_more} style={[actionStyle,{flex:1,opacity:!data.has_more?0.5:1}]} onPress={()=>setQuery(q=>({...q,page:q.page+1}))}><Text style={{color:colors.blue}}>Siguiente</Text></Pressable>
   </View>
  </>}
 </>;
}
