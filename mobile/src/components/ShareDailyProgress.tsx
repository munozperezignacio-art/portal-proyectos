import {Ionicons} from '@expo/vector-icons';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ProgressActivities,type Activity,type ActivityStatus} from './ProgressActivities';
import {Alert,Pressable,Text,TextInput,View} from 'react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {supabase} from '@/lib/supabase';
import {reportDiagram} from '@/lib/reportDiagram.mjs';
import {useTheme} from '@/theme/ThemeProvider';
import {productionDate,progressShareMessage,structureTotals} from '@/lib/progressShare.mjs';
export {productionDate} from '@/lib/progressShare.mjs';
type Row=Record<string,any>;
const idle:ActivityStatus={dirty:false,valid:true,canWrite:false,loaded:false};

// Reporte del día para WhatsApp: actividades por hora de toda la fecha, avance por partida y estructura, y diagrama.
// `reportId` es el reporte desde donde se abrió (recibe las actividades nuevas); sin él se usa el primero del día.
export function ShareDailyProgress({date,entries,workId,workName,reportId,sender='',initiallyOpen=false}:{reportId?:number,date:string,entries:{part:Row,history:Row[]}[],workId:number,workName:string,sender?:string,initiallyOpen?:boolean}){
 const {colors}=useTheme(),[open,setOpen]=useState(initiallyOpen),[rows,setRows]=useState<Activity[]>([]),[status,setStatus]=useState<ActivityStatus>(idle),[busy,setBusy]=useState(false);
 const [specialty,setSpecialty]=useState<{elements:Row[];sessions:Row[]}|null>(null);
 const saver=useRef<(()=>Promise<boolean>)|null>(null);
 const receive=useCallback((next:Activity[],state:ActivityStatus)=>{setRows(next);setStatus(state);},[]);
 const groups=entries.map(e=>({...e,day:e.history.filter(r=>productionDate(r)===date)})).filter(e=>e.day.length);
 const idsOf=useCallback((day:string)=>[...new Set(entries.flatMap(e=>e.history).filter(r=>r.id!=null&&productionDate(r)===day).map(r=>Number(r.id)))].sort((a,b)=>a-b),[entries]);
 const dayIds=useMemo(()=>[...new Set([...idsOf(date),...(reportId?[reportId]:[])])].sort((a,b)=>a-b),[idsOf,date,reportId]);
 const previousDays=useMemo(()=>[...new Set(entries.flatMap(e=>e.history).map(productionDate).filter(d=>d&&d<date))].sort().reverse().slice(0,7).map(idsOf),[entries,date,idsOf]);
 const original=[...new Set(groups.flatMap(g=>g.day.map(r=>String(r.observaciones||r.observacion||r.comentario||'').trim())).filter(Boolean))].join('\n');
 const [notes,setNotes]=useState(original);
 useEffect(()=>{setNotes(original);},[original]);
 useEffect(()=>{if(!open)return;let live=true;setSpecialty(null);Promise.resolve(supabase.rpc('specialty_api',{p_work:workId,p_action:'state',p_data:{}})).then(({data,error})=>{if(live&&!error&&data)setSpecialty({elements:data.elements||[],sessions:data.sessions||[]});}).catch(()=>{});return()=>{live=false;};},[open,workId]);
 const label=date.split('-').reverse().join('-');
 const message=progressShareMessage(workName,date,rows,entries,notes,{sender,structures:structureTotals(specialty?.elements||[])});
 const blocked=!status.loaded?'Cargando actividades…':!rows.length?'Agrega al menos una actividad para compartir.':!status.valid?'Corrige las actividades marcadas para compartir.':'';
 async function share(){if(busy||blocked)return;setBusy(true);try{
 if(status.dirty&&!(await saver.current?.()))return;
 let data=specialty;if(!data){const loaded=await supabase.rpc('specialty_api',{p_work:workId,p_action:'state',p_data:{}});if(loaded.error)throw loaded.error;data={elements:loaded.data.elements||[],sessions:loaded.data.sessions||[]};}
 const diagrams=groups.flatMap(g=>{const points=reportDiagram(data!.elements,data!.sessions,g.part.id,date);return points.length?[{title:workName+' · '+label+' · '+g.part.partida,points}]:[];});
 const native=requireOptionalNativeModule('ObraxisUpdater');if(typeof native?.shareProgress!=='function')throw Error('La función requiere actualizar la APK.');
 await native.shareProgress(progressShareMessage(workName,date,rows,entries,notes,{sender,structures:structureTotals(data.elements)}),JSON.stringify(diagrams));
 }catch(e:any){Alert.alert('No se pudo compartir',e.message);}finally{setBusy(false);}}
 const style={color:colors.ink,borderColor:colors.line,borderWidth:1,borderRadius:8,padding:8};
 const off=busy||!!blocked;
 return <View style={{gap:8}}>{!initiallyOpen&&<Pressable accessibilityRole="button" accessibilityState={{expanded:open}} style={({pressed})=>({backgroundColor:pressed?'#064e3b':'#08704c',padding:12,borderRadius:12,flexDirection:'row',alignItems:'center',gap:8})} onPress={()=>setOpen(!open)}><Ionicons name="logo-whatsapp" size={22} color="white"/><Text style={{color:'white',fontWeight:'700'}}>{open?'Cerrar reporte del día':'Reporte del día para WhatsApp'}</Text></Pressable>}
  {open&&<><ProgressActivities reportIds={dayIds} targetId={reportId??dayIds[0]} previousDays={previousDays} onChange={receive} saverRef={saver}/>
   <Text style={{color:colors.ink,fontWeight:'700'}}>Observaciones para compartir</Text><TextInput multiline style={style} value={notes} onChangeText={setNotes}/>
   <Text style={{color:colors.muted}}>Vista previa del mensaje</Text>
   <Text style={{color:colors.ink,backgroundColor:colors.soft,borderRadius:12,padding:12,lineHeight:20}}>{message.split(/\*([^*\n]+)\*/).map((part,i)=>i%2?<Text key={i} style={{fontWeight:'800'}}>{part}</Text>:part)}</Text>
   {!!blocked&&<Text style={{color:colors.muted}}>{blocked}</Text>}
   <Pressable accessibilityRole="button" accessibilityState={{disabled:off}} disabled={off} style={({pressed})=>({backgroundColor:pressed?'#064e3b':'#08704c',opacity:off?0.5:1,padding:16,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8})} onPress={share}><Ionicons name="logo-whatsapp" size={22} color="white"/><Text style={{color:'white',fontWeight:'700',fontSize:16}}>{busy?'Preparando…':status.dirty&&status.canWrite?'Guardar y compartir':'Compartir texto y diagrama'}</Text></Pressable></>}</View>;
}
