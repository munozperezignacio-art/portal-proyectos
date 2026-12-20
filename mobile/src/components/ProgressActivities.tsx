import {Ionicons} from '@expo/vector-icons';
import {useEffect,useMemo,useRef,useState,type MutableRefObject} from 'react';
import {Modal,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {supabase} from '@/lib/supabase';
import {useTheme} from '@/theme/ThemeProvider';
import {activitiesByReport,activityIssues,activityMinutes,durationText,mergeDayActivities,sameActivities,totalMinutes,type DayActivity} from '@/lib/progressShare.mjs';
export type Activity=DayActivity;
type State={reportId:number;revision:number;can_write:boolean;entries:Activity[];catalog:{nombre:string}[];parts:{id:number;partida:string}[]};
export type ActivityStatus={dirty:boolean;valid:boolean;canWrite:boolean;loaded:boolean};
const pad=(n:number)=>String(n).padStart(2,'0');
const clock=(minutes:number)=>`${pad(Math.floor(Math.min(minutes,1439)/60))}:${pad(Math.min(minutes,1439)%60)}`;
const minutesOf=(value:string)=>/^\d\d:\d\d$/.test(value)?Number(value.slice(0,2))*60+Number(value.slice(3)):NaN;
const nowClock=()=>{const d=new Date();return clock(d.getHours()*60+Math.round(d.getMinutes()/5)*5);};
const loadReport=async(id:number):Promise<State>=>{const {data,error}=await supabase.rpc('report_progress_activities',{p_report:id});if(error)throw error;return {...data,reportId:id};};
const workHours=Array.from({length:15},(_,n)=>n+6),allHours=Array.from({length:24},(_,n)=>n),quarters=[0,15,30,45],allMinutes=Array.from({length:12},(_,n)=>n*5);

// Actividades por hora del día. Junta las de todos los reportes de la fecha (`reportIds`); cada una sigue
// guardada en su reporte y las nuevas van a `targetId`. `saverRef` permite guardar desde el botón de compartir.
export function ProgressActivities({reportIds,targetId,previousDays=[],onChange,saverRef}:{reportIds:number[];targetId:number;previousDays?:number[][];onChange?:(rows:Activity[],status:ActivityStatus)=>void;saverRef?:MutableRefObject<(()=>Promise<boolean>)|null>}){
 const {colors:c}=useTheme();
 const [states,setStates]=useState<State[]>([]),[rows,setRows]=useState<Activity[]>([]),[busy,setBusy]=useState(true),[dirty,setDirty]=useState(false),[attempted,setAttempted]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [pick,setPick]=useState<number|null>(null),[time,setTime]=useState<{index:number;field:'inicio'|'termino'}|null>(null),[moreHours,setMoreHours]=useState(false),[moreMinutes,setMoreMinutes]=useState(false);
 const idsKey=reportIds.join(','),ids=useMemo(()=>idsKey?idsKey.split(',').map(Number):[],[idsKey]);
 const report=useRef(onChange);useEffect(()=>{report.current=onChange;});
 useEffect(()=>{let live=true;setBusy(true);setStates([]);setRows([]);setDirty(false);setAttempted(false);setError('');setNotice('');
  Promise.all(ids.map(loadReport)).then(loaded=>{if(!live)return;setStates(loaded);setRows(mergeDayActivities(loaded));}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};
 },[ids]);
 const canWrite=states.length>0&&states.every(s=>s.can_write),enabled=canWrite&&!busy;
 const issues=activityIssues(rows),valid=!issues.some(Boolean);
 useEffect(()=>{report.current?.(rows,{dirty,valid,canWrite,loaded:states.length>0});},[rows,dirty,valid,canWrite,states.length]);
 const showIssue=(i:number)=>!!issues[i]&&(attempted||(!issues[i].startsWith('Falta')&&!issues[i].startsWith('Completa')));
 function change(next:Activity[]){setRows(next);setDirty(true);setNotice('');}
 function update(index:number,values:Partial<Activity>){change(rows.map((r,i)=>i===index?{...r,...values}:r));}
 async function save(){
  setError('');setAttempted(true);
  if(!valid){setError('Corrige las actividades marcadas antes de guardar.');return false;}
  setBusy(true);
  try{
   const wanted=activitiesByReport(rows,ids,targetId),next=[...states];
   for(let k=0;k<next.length;k++){
    const state=next[k];if(sameActivities(wanted[state.reportId],state.entries))continue;
    const {data,error}=await supabase.rpc('report_progress_activities',{p_report:state.reportId,p_entries:wanted[state.reportId],p_revision:state.revision});if(error)throw error;
    next[k]={...data,reportId:state.reportId};
   }
   setStates(next);setRows(mergeDayActivities(next));setDirty(false);setAttempted(false);setNotice('Actividades y tiempos guardados.');return true;
  }catch(e:any){setError(e.message);return false;}finally{setBusy(false);}
 }
 const saveNow=useRef(save);useEffect(()=>{saveNow.current=save;});
 useEffect(()=>{if(saverRef)saverRef.current=()=>saveNow.current();},[saverRef]);
 async function repeatLast(){
  setError('');setBusy(true);
  try{
   for(const day of previousDays){const found=mergeDayActivities(await Promise.all(day.map(loadReport)));if(found.length){change(found.map(r=>({inicio:r.inicio,termino:r.termino,actividad:r.actividad,partida_id:r.partida_id})));setNotice('Se copiaron las actividades del último día. Ajusta las horas si cambiaron.');return;}}
   setNotice('No hay actividades de días anteriores para repetir.');
  }catch(e:any){setError(e.message);}finally{setBusy(false);}
 }
 const input={borderWidth:1,borderColor:c.line,borderRadius:12,padding:12,color:c.ink,backgroundColor:c.surface};
 const button={padding:12,borderRadius:12,backgroundColor:c.soft,borderWidth:1,borderColor:c.line};
 const chip=(active:boolean)=>({minWidth:52,paddingVertical:12,paddingHorizontal:10,borderRadius:12,alignItems:'center' as const,backgroundColor:active?c.primary:c.soft,borderWidth:1,borderColor:active?c.primary:c.line});
 const chipText=(active:boolean)=>({color:active?c.onPrimary:c.ink,fontWeight:active?'800' as const:'500' as const});
 const editing=time?rows[time.index]:null,value=editing&&time?editing[time.field]||'':'',hour=value?Number(value.slice(0,2)):null,minute=value?Number(value.slice(3)):null;
 const setPart=(k:0|1,n:number)=>{if(!time)return;const parts=(value||'08:00').split(':');parts[k]=pad(n);update(time.index,{[time.field]:parts.join(':')});};
 const closeTime=()=>{setTime(null);setMoreHours(false);setMoreMinutes(false);};
 const start=editing?minutesOf(editing.inicio):NaN;
 const total=totalMinutes(rows),meta=states[0];
 return <View style={{gap:10}}><Text accessibilityRole="header" style={{color:c.ink,fontWeight:'700',fontSize:17}}>Actividades del día</Text><Text style={{color:c.muted}}>Un solo registro para toda la jornada: inicio, término y actividad.</Text>
  {rows.map((r,i)=>{const bad=showIssue(i),minutes=activityMinutes(r);return <View key={i} style={{...input,gap:8,backgroundColor:bad?c.redSoft:c.soft,borderColor:bad?c.danger:c.line}}><View style={{flexDirection:'row',gap:8}}>{(['inicio','termino'] as const).map(field=><Pressable key={field} disabled={!enabled} accessibilityRole="button" accessibilityLabel={`${field==='inicio'?'Inicio':'Término'} actividad ${i+1}`} style={{...input,flex:1}} onPress={()=>setTime({index:i,field})}><Text style={{color:c.muted,fontSize:12}}>{field==='inicio'?'Inicio':'Término'}</Text><Text style={{color:r[field]?c.ink:c.blue,fontSize:18,fontWeight:'700'}}>{r[field]||'Elegir'}</Text></Pressable>)}</View>
   <View style={{flexDirection:'row',gap:8}}><TextInput accessibilityLabel={`Actividad ${i+1}`} editable={enabled} style={{...input,flex:1}} maxLength={300} value={r.actividad} placeholder="Actividad. Ej.: Charla y HCR" placeholderTextColor={c.muted} onChangeText={actividad=>update(i,{actividad,partida_id:null})}/><Pressable disabled={!enabled} accessibilityRole="button" accessibilityLabel={`Elegir actividad ${i+1} de la lista`} style={{...button,justifyContent:'center'}} onPress={()=>setPick(i)}><Ionicons name="list" size={20} color={c.blue}/></Pressable></View>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text accessibilityRole={bad?'alert':undefined} style={{flex:1,color:bad?c.danger:c.muted,fontWeight:bad?'700':'400'}}>{bad?issues[i]:minutes>0?durationText(minutes):'Completa el horario'}</Text>{enabled&&<Pressable accessibilityRole="button" accessibilityLabel={`Quitar actividad ${i+1}`} hitSlop={8} onPress={()=>change(rows.filter((_,j)=>j!==i))}><Ionicons name="trash-outline" size={22} color={c.danger}/></Pressable>}</View>
  </View>;})}
  {busy&&<Text style={{color:c.muted}}>Cargando…</Text>}
  {!busy&&!rows.length&&<Text style={{color:c.muted}}>Sin actividades registradas para este día.</Text>}
  {rows.length>0&&<Text style={{color:c.ink,fontWeight:'700'}}>Total registrado: {durationText(total)||'0 min'}</Text>}
  {enabled&&<Pressable accessibilityRole="button" style={button} onPress={()=>change([...rows,{inicio:rows.at(-1)?.termino||'',termino:'',actividad:'',partida_id:null}])}><Text style={{color:c.blue,fontWeight:'700'}}>+ Agregar actividad</Text></Pressable>}
  {enabled&&!rows.length&&previousDays.length>0&&<Pressable accessibilityRole="button" style={button} onPress={repeatLast}><Text style={{color:c.blue,fontWeight:'700'}}>Repetir actividades del último día</Text></Pressable>}
  {canWrite&&dirty&&<Pressable accessibilityRole="button" disabled={busy} style={{...button,opacity:busy?0.5:1}} onPress={save}><Text style={{color:c.blue,fontWeight:'700'}}>Solo guardar</Text></Pressable>}
  {!!notice&&<Text style={{color:c.success}}>{notice}</Text>}{!!error&&<Text accessibilityRole="alert" style={{color:c.danger}}>{error}</Text>}
  <Modal transparent visible={pick!==null} onRequestClose={()=>setPick(null)}><View style={{flex:1,justifyContent:'center',padding:20,backgroundColor:c.overlay}}><View style={{backgroundColor:c.surface,borderRadius:20,padding:16,maxHeight:'80%',gap:10}}><Text style={{color:c.ink,fontWeight:'700'}}>Elegir actividad</Text><ScrollView contentContainerStyle={{gap:6}}>{meta?.parts.map(p=><Pressable key={`p${p.id}`} style={button} onPress={()=>{update(pick!,{actividad:p.partida,partida_id:p.id});setPick(null);}}><Text style={{color:c.ink}}>{p.partida}</Text></Pressable>)}{meta?.catalog.map(p=><Pressable key={p.nombre} style={button} onPress={()=>{update(pick!,{actividad:p.nombre,partida_id:null});setPick(null);}}><Text style={{color:c.ink}}>{p.nombre}</Text></Pressable>)}</ScrollView><Pressable style={button} onPress={()=>setPick(null)}><Text style={{color:c.blue}}>Cancelar</Text></Pressable></View></View></Modal>
  <Modal transparent visible={time!==null} onRequestClose={closeTime}><View style={{flex:1,justifyContent:'center',padding:20,backgroundColor:c.overlay}}><View style={{backgroundColor:c.surface,borderRadius:20,padding:16,maxHeight:'90%'}}><ScrollView contentContainerStyle={{gap:12}}>
   <Text accessibilityRole="header" style={{color:c.ink,fontWeight:'700',fontSize:17}}>{time?.field==='inicio'?'Hora de inicio':'Hora de término'}</Text>
   <Text style={{color:c.ink,fontSize:32,fontWeight:'800',textAlign:'center'}}>{value||'--:--'}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Pressable accessibilityRole="button" style={chip(false)} onPress={()=>time&&update(time.index,{[time.field]:nowClock()})}><Text style={chipText(false)}>Ahora</Text></Pressable>
    {time?.field==='termino'&&!Number.isNaN(start)&&[[30,'+30 min'],[60,'+1 h'],[120,'+2 h']].map(([add,label])=><Pressable key={label} accessibilityRole="button" style={chip(false)} onPress={()=>update(time.index,{termino:clock(start+Number(add))})}><Text style={chipText(false)}>{label}</Text></Pressable>)}
   </View>
   <Text style={{color:c.muted}}>Hora</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(moreHours||(hour!==null&&!workHours.includes(hour))?allHours:workHours).map(n=><Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} horas`} style={chip(hour===n)} onPress={()=>setPart(0,n)}><Text style={chipText(hour===n)}>{pad(n)}</Text></Pressable>)}{!moreHours&&<Pressable accessibilityRole="button" style={chip(false)} onPress={()=>setMoreHours(true)}><Text style={chipText(false)}>Otras</Text></Pressable>}</View>
   <Text style={{color:c.muted}}>Minutos</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(moreMinutes||(minute!==null&&!quarters.includes(minute))?[...new Set([...allMinutes,...(minute!==null?[minute]:[])])].sort((a,b)=>a-b):quarters).map(n=><Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n} minutos`} style={chip(minute===n)} onPress={()=>setPart(1,n)}><Text style={chipText(minute===n)}>{pad(n)}</Text></Pressable>)}{!moreMinutes&&<Pressable accessibilityRole="button" style={chip(false)} onPress={()=>setMoreMinutes(true)}><Text style={chipText(false)}>Otro minuto</Text></Pressable>}</View>
   <Pressable accessibilityRole="button" style={{padding:14,borderRadius:12,backgroundColor:c.primary,alignItems:'center'}} onPress={closeTime}><Text style={{color:c.onPrimary,fontWeight:'700'}}>Listo</Text></Pressable>
  </ScrollView></View></View></Modal>
 </View>;
}
