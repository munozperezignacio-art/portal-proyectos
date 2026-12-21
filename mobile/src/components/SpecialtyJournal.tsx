import {useCallback,useEffect,useMemo,useState} from 'react';
import {Alert,AppState,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import {randomUUID} from 'expo-crypto';
import {supabase} from '@/lib/supabase';
import {createJournalStore} from '@/lib/specialtyJournal.mjs';
import {useTheme} from '@/theme/ThemeProvider';
import {SpecialtyTopographyJournal} from './SpecialtyTopographyJournal';
import {configuredPileParts} from '@/lib/topographyJournal.mjs';
import type {Profile} from '@/lib/types';
import {matchesPile,sortPiles} from '@/lib/pileSearch.mjs';
import {DateField} from './DateField';
import {SpecialtyPileCard} from './SpecialtyPileCard';
import {validInputDate} from '@/lib/dateInput';
import {blockingReports,crewForNewPile,crewName,defaultJournalCrew,findJournal,journalCrewKey,missingCrewPiles,pilesByCrew} from '@/lib/pileCrew.mjs';
type Row=Record<string,any>;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function SpecialtyJournal({profile,workId,parts,onSaved,initialOpen=false,quantityAction,onOpenChange,lockedPartId=0,initialMode='journal',embedded=false}:{profile:Profile;workId:number;parts:Row[];onSaved:()=>void;initialOpen?:boolean;quantityAction?:import('react').ReactNode;onOpenChange?:(open:boolean)=>void;lockedPartId?:number;initialMode?:string;embedded?:boolean}){
 const {colors}=useTheme();
 const [workDate,setWorkDate]=useState(''),[journalCrew,setJournalCrew]=useState<string|null>(null);
 const [open,setOpen]=useState(initialOpen),[state,setState]=useState<Row>({settings:[],elements:[],sessions:[],protocols:[]}),[selectedPartId,setPartId]=useState(0),[draft,setDraft]=useState<Row|null>(null),[message,setMessage]=useState(''),[search,setSearch]=useState(''),[tab,setTab]=useState('journal');
 const partId=lockedPartId||selectedPartId||state.settings[0]?.partida_id||0;
 useEffect(()=>{if(embedded){setOpen(true);setTab(initialMode);}},[embedded,initialMode]);
 const cache=`obraxis:specialty:catalog:${profile.empresa}:${profile.auth_user_id||profile.id}:${workId}`;
 const call=useCallback(async(action:string,data:Row={})=>{const result=await supabase.rpc('specialty_api',{p_work:workId,p_action:action,p_data:data});if(result.error)throw result.error;return result.data;},[workId]);
 const load=useCallback(async()=>{try{const network=await NetInfo.fetch();if(network.isConnected===false||network.isInternetReachable===false){const saved=await AsyncStorage.getItem(cache);if(!saved)throw new Error('Abre esta especialidad con conexión para descargar su catálogo primero.');setState(JSON.parse(saved));setMessage('Sin conexión: catálogo guardado en este teléfono.');return;}const next=await call('state');await AsyncStorage.setItem(cache,JSON.stringify(next));setState(next);}catch(e:any){setMessage(e.message);}},[cache,call]);
 // Load the catalog from the server/cache when the work changes.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{void load();},[load]);
 const journal=useMemo(()=>createJournalStore({storage:AsyncStorage,send:call,uuid:randomUUID,scope:`${profile.empresa}:${profile.auth_user_id||profile.id}:${workId}:${partId}`}),[call,profile.empresa,profile.auth_user_id,profile.id,workId,partId]);
 useEffect(()=>{let alive=true;journal.read().then(s=>{if(alive)setDraft(s.draft||null);});return()=>{alive=false;};},[journal]);
 const sync=useCallback(async()=>{try{const response=await journal.sync();const local=await journal.read();setDraft(local.draft||null);if(response){setMessage(response.cancelled?'Jornada cancelada sin registrar avance':local.draft?'Jornada sincronizada':'Cierre sincronizado. Avance registrado una sola vez.');if(!local.draft){await load();onSaved();}}}catch(e:any){setDraft((await journal.read()).draft||null);setMessage(`Guardado en el teléfono. Pendiente de sincronización: ${e.message}`);}},[journal,load,onSaved]);
 useEffect(()=>{if(!open||tab!=='journal'||state.can_execute!==true)return;const timer=setInterval(sync,8000);const network=NetInfo.addEventListener(s=>{if(s.isConnected)sync();});const app=AppState.addEventListener('change',s=>{if(s==='active')sync();});return()=>{clearInterval(timer);network();app.remove();};},[open,tab,state.can_execute,sync]);
 const edit=async(next:Row)=>{setDraft(next);try{await journal.edit(next);setMessage('Guardado en el teléfono');}catch(e:any){setMessage(`No se pudo guardar localmente: ${e.message}`);}};
 const cfg=state.settings.find((s:Row)=>s.partida_id===partId),elements=state.elements.filter((e:Row)=>e.partida_id===partId),rows:Row[]=draft?.datos?.pilas||[];
 const crews:Row[]=state.crews||[];
 // Con dos o más cuadrillas, cada supervisor abre la jornada de su cuadrilla; '' es una jornada para todas.
 const chosenCrew=crews.length<2?defaultJournalCrew(crews):journalCrew??defaultJournalCrew(crews);
 const found=findJournal(state.sessions,{partId,date:workDate,crew:chosenCrew,crews});
 const startBlocked=found.blocked||(!found.session&&blockingReports(state.reports,{partId,date:workDate,crew:crews.length>1?chosenCrew:''}).length?'Ya existe un avance por cantidad de esta partida ese día.':'');
 const draftCrew=draft?journalCrewKey(draft,crews):'';
 const canExecute=state.can_execute===true,canTopo=state.can_topography===true;
 const configured=configuredPileParts(state.settings,parts);
 const active=open&&configured.length>0;
 // Notify the parent in the press event so its summary and this view change
 // together. The effect below only reconciles catalogue/initial-state changes.
 const openJournal=(mode:string)=>{onOpenChange?.(true);setTab(mode);setOpen(true);};
 const closeJournal=()=>{onOpenChange?.(false);setOpen(false);setSearch('');};
 useEffect(()=>{onOpenChange?.(active);},[active,onOpenChange]);
 const input={minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,paddingHorizontal:12,paddingVertical:10,fontSize:15,color:colors.ink,backgroundColor:colors.surface} as const;
 const button=(label:string,fn:()=>void,disabled=false,kind:'primary'|'plain'|'danger'|'done'='primary')=><Pressable accessibilityRole="button" disabled={disabled} onPress={fn} style={({pressed})=>({minHeight:48,paddingVertical:12,paddingHorizontal:14,borderRadius:13,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:disabled?colors.line:kind==='primary'?colors.primary:kind==='done'?colors.success:kind==='danger'?colors.redSoft:colors.line,backgroundColor:disabled?colors.soft:kind==='primary'?colors.primary:kind==='done'?colors.success:kind==='danger'?colors.redSoft:colors.surface,opacity:pressed?.8:1})}><Text style={{fontSize:14,textAlign:'center',color:disabled?colors.muted:kind==='primary'||kind==='done'?colors.onPrimary:kind==='danger'?colors.red:colors.blue,fontWeight:'700'}}>{label}</Text></Pressable>;
 const bucketVolume=Number(String(cfg?.datos_fijos?.volumen_cuchara??'').replace(',','.'))||0,bucket=bucketVolume>0;
 return <View style={{gap:10}}>{!active&&quantityAction}{!active&&configured.length>0&&<View style={{gap:8}}>{canExecute&&button('Pilas de grava · Ejecución',()=>openJournal('journal'))}{canTopo&&button('Pilas de grava · Topografía',()=>openJournal('topography'))}</View>}{active&&<>
  {!embedded&&button('Volver al resumen de avances',closeJournal)}
  {tab==='journal'&&!embedded&&<Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700',color:colors.ink}}>Pilas de grava · Ejecución</Text>}
  {message?<Text accessibilityRole="alert" style={{color:colors.ink}}>{message}</Text>:null}
  {!embedded&&(configured.length===1?<Text style={{color:colors.muted}}>{parts.find(p=>p.id===partId)?.partida}</Text>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{configured.map((s:Row)=><View key={s.partida_id}>{button(parts.find(p=>p.id===s.partida_id)?.partida||String(s.partida_id),()=>{setPartId(s.partida_id);setSearch('');})}</View>)}</View>)}
  {!cfg?<Text style={{color:colors.muted}}>No hay especialidad configurada para esta obra. Configura la partida, el catálogo y los responsables desde la web antes de trabajar sin conexión.</Text>:<>
  {tab==='journal'&&(!canExecute?<Text style={{color:colors.muted}}>Tu rol no tiene permiso para registrar avances en esta obra.</Text>:!draft?<><Text style={{color:colors.ink}}>Fecha de la jornada</Text><DateField value={workDate} onChange={setWorkDate}/>{crews.length>1&&<><Text style={{color:colors.ink}}>Cuadrilla de la jornada</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[...crews.map(c=>[String(c.id),c.mia?`${c.nombre} (tuya)`:c.nombre]),['','Todas']].map(([value,label])=>{const on=chosenCrew===value;return <Pressable key={value||'all'} accessibilityRole="button" accessibilityState={{selected:on}} onPress={()=>setJournalCrew(value)} style={{minHeight:44,paddingHorizontal:14,borderRadius:12,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:on?colors.primary:colors.line,backgroundColor:on?colors.primary:colors.surface}}><Text style={{fontWeight:'700',color:on?colors.onPrimary:colors.ink}}>{label}</Text></Pressable>;})}</View><Text style={{color:colors.muted,fontSize:13}}>{chosenCrew?'Las pilas y el avance de esta jornada quedan en esa cuadrilla.':'Una jornada para todas: eliges la cuadrilla de cada pila.'}</Text></>}{validInputDate(workDate)&&startBlocked?<Text accessibilityRole="alert" style={{color:colors.ink,fontSize:13}}>{startBlocked}</Text>:null}{button(found.session?'Continuar jornada':'Iniciar jornada',()=>{if(!validInputDate(workDate)||startBlocked)return;edit(found.session||{id:randomUUID(),partida_id:partId,fecha:workDate,revision:0,...(crews.length>1&&chosenCrew?{cuadrilla_id:Number(chosenCrew)}:{}),datos:{pilas:[],observaciones:''}});},!validInputDate(workDate)||workDate>today()||workDate<cfg.activa_desde||!!startBlocked)}</>:<>
   <View style={{flexDirection:'row',gap:8}}>{[[String(rows.length),'pilas en la jornada'],[String(rows.filter(r=>r.terminada).length),'terminadas']].map(([value,label])=><View key={label} style={{flex:1,padding:12,borderRadius:14,backgroundColor:colors.blueSoft}}><Text style={{fontSize:22,fontWeight:'700',color:colors.ink}}>{value}</Text><Text style={{fontSize:13,color:colors.muted}}>{label}</Text></View>)}</View>
   {crews.length>1&&!draftCrew&&pilesByCrew(rows,crews).length>0&&<Text style={{color:colors.ink,fontSize:13}}>Terminadas por cuadrilla: {pilesByCrew(rows,crews).map(c=>`${c.nombre} ${c.count}`).join(' · ')}</Text>}
   <Text style={{color:colors.muted,fontSize:13}}>Jornada del {draft.fecha.slice(8,10)}/{draft.fecha.slice(5,7)}/{draft.fecha.slice(0,4)}{draftCrew&&crews.length>1?` · ${crewName(crews,draftCrew)}`:''}. Se guarda sola en el teléfono.</Text>
   {!bucket&&<View accessibilityRole="alert" style={{padding:12,borderRadius:12,backgroundColor:colors.amberSoft}}><Text style={{color:colors.ink,fontSize:13,lineHeight:19}}>Falta el volumen del balde de esta partida. Pide que lo configuren en Calidad (web); sin ese dato la jornada no se puede cerrar.</Text></View>}
   <TextInput accessibilityLabel="Buscar pila" style={input} placeholder="Buscar número de pila o frente" placeholderTextColor={colors.muted} value={search} onChangeText={setSearch}/>
   {!draft.closeRequested&&search&&<ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:200}}>{sortPiles(elements).filter((e:Row)=>matchesPile(e,search)&&!e.sesion_id&&!rows.some(r=>r.element_id===e.id)).map((e:Row)=><View key={e.id} style={{marginBottom:6}}>{button(`+ Pila ${e.numero} · ${e.frente||'Sin frente'}`,()=>{edit({...draft,datos:{...draft.datos,pilas:[...rows,{element_id:e.id,equipo:'',paladas:'',volumen:'',longitud:'',terminada:false,...(draftCrew?{}:{cuadrilla_id:crewForNewPile(rows,crews)})}]}});setSearch('');},false,'plain')}</View>)}</ScrollView>}
   {rows.map(r=>{const volume=r.paladas!==''&&bucketVolume>0?(Number(r.paladas)*bucketVolume).toLocaleString('es-CL',{maximumFractionDigits:6})+' m³':'';return <SpecialtyPileCard key={r.element_id} row={r} crews={draftCrew?[]:crews} numero={String(elements.find((e:Row)=>e.id===r.element_id)?.numero??'')} volume={volume} locked={!!draft.closeRequested} onChange={next=>edit({...draft,datos:{...draft.datos,pilas:rows.map(p=>p.element_id===r.element_id?next:p)}})} onRemove={()=>edit({...draft,datos:{...draft.datos,pilas:rows.filter(p=>p.element_id!==r.element_id)}})}/>;})}
   <TextInput accessibilityLabel="Comentarios generales del reporte" multiline editable={!draft.closeRequested} style={input} value={draft.datos.observaciones||''} placeholder="Comentarios generales del reporte" placeholderTextColor={colors.muted} onChangeText={observaciones=>edit({...draft,datos:{...draft.datos,observaciones}})}/>
   {button(draft.cancelRequested?'Cancelación pendiente':draft.closeRequested?'Cierre pendiente de sincronización':'Cerrar jornada',()=>{const missing=draftCrew?[]:missingCrewPiles(rows,crews);if(missing.length)return Alert.alert('Falta la cuadrilla',`Indica qué cuadrilla ejecutó ${missing.length===1?'la pila':'las pilas'} ${missing.map(r=>elements.find((e:Row)=>e.id===r.element_id)?.numero).filter(Boolean).join(', ')} antes de cerrar.`);Alert.alert('Cerrar jornada',crews.length>1&&!draftCrew?'Se sumarán únicamente las pilas terminadas, separadas por cuadrilla. Calidad continuará por separado.':'Se sumarán únicamente las pilas terminadas. Calidad continuará por separado.',[{text:'Cancelar',style:'cancel'},{text:'Cerrar',onPress:async()=>{await journal.close();setDraft((await journal.read()).draft);await sync();await sync();}}]);},!!draft.closeRequested)}<View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}>{button('Sincronizar',sync,false,'plain')}</View><View style={{flex:1}}>{button('Cancelar jornada',()=>Alert.alert('¿Cancelar la jornada?','Se descartarán las pilas y comentarios sin generar avance.',[{text:'Volver',style:'cancel'},{text:'Cancelar jornada',style:'destructive',onPress:async()=>{await journal.cancel();setDraft((await journal.read()).draft);await sync();await sync();}}]),!!draft.closeRequested,'danger')}</View></View>
  </>)}
  {tab==='topography'&&<SpecialtyTopographyJournal key={`topography:${partId}`} elements={elements} sessions={state.sessions} partId={partId} disabled={!canTopo} call={call} scope={`${cache}:topography-journal:${partId}`} onSaved={load}/>}
  </>}
 </>}</View>;
}
