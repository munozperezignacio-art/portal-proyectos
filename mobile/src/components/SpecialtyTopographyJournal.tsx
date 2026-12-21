import {useEffect,useState,useRef} from 'react';
import {AppState,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {Card,Empty,SearchField} from '@/components/ui';
import {useTheme} from '@/theme/ThemeProvider';
import {Ionicons} from '@expo/vector-icons';
import {pendingTopography,topographyControlKeys,topographyFields,topographyPayload} from '@/lib/topographyJournal.mjs';
import {usePileExtras} from './SpecialtyPileCard';
import {matchesPile,sortPiles} from '@/lib/pileSearch.mjs';
type Row=Record<string,any>;
function JournalButton({label,onPress,disabled}:{label:string;onPress:()=>void;disabled:boolean}){
 const {colors}=useTheme();return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{backgroundColor:colors.primary,borderRadius:12,padding:14,opacity:disabled?0.5:1}}><Text style={{color:colors.onPrimary,fontWeight:'700'}}>{label}</Text></Pressable>;
}
// Tarjeta de una pila en Topografía: se pliega tocando el encabezado y tiene los íconos de BST/CST y comentario.
function TopographyPileCard({row,element,locked,canRemove,onChange,onRemove}:{row:Row;element?:Row;locked:boolean;canRemove:boolean;onChange:(next:Row)=>void;onRemove:()=>void}){
 const {colors}=useTheme();
 const [expanded,setExpanded]=useState(true);
 const numero=String(element?.numero??'');
 // Lo no editado en esta fila se muestra desde lo ya guardado en la pila.
 const shown={...row,...Object.fromEntries(topographyControlKeys.map(key=>[key,row[key]??row.baseTopography?.[key]??'']))};
 const extras=usePileExtras({row:shown,numero,locked,set:(key,value)=>onChange({...row,[key]:value})});
 const input={borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,color:colors.ink,backgroundColor:colors.surface};
 const filled=String(row.cota_inicial??'')!==''&&String(row.cota_final??'')!=='';
 return <Card>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`Pila ${numero}. ${expanded?'Ocultar':'Ver'} detalle`} accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={{flex:1,minWidth:0,minHeight:44,flexDirection:'row',alignItems:'center',gap:8}}>
    <Ionicons name={filled?'checkmark-circle':'ellipse-outline'} size={22} color={filled?colors.success:colors.muted}/>
    <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{color:colors.ink,fontWeight:'700'}}>Pila {numero} · {element?.frente||'Sin frente'}</Text>{!expanded&&<Text numberOfLines={1} style={{color:colors.muted,fontSize:13}}>{filled?`Cotas ${row.cota_inicial} → ${row.cota_final}`:'Faltan cotas'}{['BST','CST'].includes(shown.tipo_control)?` · ${shown.tipo_control}`:''}</Text>}</View>
    <Ionicons name={expanded?'chevron-up':'chevron-down'} size={18} color={colors.muted}/>
   </Pressable>
   {extras.icons}
  </View>
  {extras.panels}
  {expanded&&<>
   {topographyFields.map(([key,label])=><View key={key}><Text style={{color:colors.muted}}>{label}</Text><TextInput accessibilityLabel={`${label} pila ${numero}`} style={input} keyboardType="numbers-and-punctuation" editable={!locked} value={String(row[key]??'')} onChangeText={v=>onChange({...row,[key]:v})}/></View>)}
   <JournalButton label="Listo, plegar" disabled={false} onPress={()=>setExpanded(false)}/>
   <JournalButton label={'Quitar pila '+numero} disabled={!canRemove} onPress={onRemove}/>
  </>}
 </Card>;
}
export function SpecialtyTopographyJournal({elements,sessions=[],partId=0,scope,disabled,call,onSaved}:{elements:Row[];sessions?:Row[];partId?:number;scope:string;disabled:boolean;call:(action:string,data:Row)=>Promise<any>;onSaved:()=>Promise<void>}){
 const {colors}=useTheme();
 const [date,setDate]=useState('');
 const [rows,setRows]=useState<Row[]>([]),[search,setSearch]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);
 const lock=useRef(false),writes=useRef(Promise.resolve());
 useEffect(()=>{let alive=true;AsyncStorage.getItem(scope).then(raw=>{if(alive){if(raw){const saved=JSON.parse(raw);setRows(saved.rows||[]);if(saved.date)setDate(saved.date);}setReady(true);}}).catch(()=>{if(alive)setMessage('No fue posible recuperar el borrador. Vuelve a abrir esta obra.');});return()=>{alive=false;};},[scope]);
 const persist=(next:Row[],day=date)=>{setRows(next);writes.current=writes.current.catch(()=>{}).then(()=>AsyncStorage.setItem(scope,JSON.stringify({date:day,rows:next})));writes.current.catch(()=>setMessage('No se pudo guardar el borrador en el teléfono.'));return writes.current;};
 const input={borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,color:colors.ink,backgroundColor:colors.surface};
 const save=async()=>{if(lock.current||disabled||!rows.length)return;lock.current=true;setBusy(true);let remaining=[...rows];let count=0;
  try{await writes.current;
   // Persist the entire validated submission before sending even its first row.
   remaining=rows.map(row=>{const element=elements.find(e=>e.id===row.element_id);if(!element)throw new Error('Una pila ya no pertenece al catálogo. Actualiza antes de continuar.');return {...row,request:row.request||{...topographyPayload(element,row,date),request_id:randomUUID()}};});
   await persist(remaining);
   // Bind by catalog UUID, never list index or execution order. Keep exact requests for retries.
   for(const row of [...remaining]){const element=elements.find(e=>e.id===row.element_id);if(!element)throw new Error('Una pila ya no pertenece al catálogo. Actualiza antes de continuar.');
    const payload=row.request||{...topographyPayload(element,row,date),request_id:randomUUID()};
    remaining=remaining.map(r=>r.element_id===row.element_id?{...r,request:payload}:r);await persist(remaining);
    try{await call('topography',payload);}catch(error:any){if(['P0001','23514','22P02'].includes(error.code)){remaining=remaining.map(r=>r.element_id===row.element_id?{...r,request:undefined}:r);await persist(remaining);}throw error;}
    count++;remaining=remaining.filter(r=>r.element_id!==row.element_id);await persist(remaining);
   }
   setMessage(`${count} pilas guardadas. Topografía vinculada sin sumar avance de ejecución.`);await onSaved();
  }catch(error:any){setMessage(`${count} pilas guardadas; ${remaining.length} pendientes. ${error.message}. El borrador se conserva para reintentar.`);await onSaved();}
  finally{lock.current=false;setBusy(false);}
 };
 const retry=useRef<()=>Promise<void>>(async()=>{});
 // Never submit an unfinished draft automatically; retry only explicitly queued journals.
 useEffect(()=>{retry.current=async()=>{if(ready&&rows.length&&rows.every(row=>row.request)&&!disabled){const network=await NetInfo.fetch();if(network.isConnected&&network.isInternetReachable!==false)await save();}};});
 useEffect(()=>{const attempt=()=>{void retry.current().catch(()=>{});};const timer=setInterval(attempt,8000);const unsubscribe=NetInfo.addEventListener(network=>{if(network.isConnected&&network.isInternetReachable!==false)attempt();});const app=AppState.addEventListener('change',state=>{if(state==='active')attempt();});return()=>{clearInterval(timer);unsubscribe();app.remove();};},[]);
 const candidates=rows.some(row=>row.request)?[]:sortPiles(elements).filter((e:Row)=>!rows.some(r=>r.element_id===e.id)&&matchesPile(e,search));
 const pending=rows.some(r=>r.request);
 const newRow=(e:Row)=>({element_id:e.id,baseRevision:e.revision_topografia,baseTopography:e.topografia||{},...Object.fromEntries(topographyFields.map(([k])=>[k,e.topografia?.[k]??'']))});
 // Atajo: pilas anotadas en Ejecución que aún no tienen cotas. La búsqueda libre sigue disponible.
 const suggested=pending?[]:pendingTopography(elements,sessions,partId,rows.map(r=>r.element_id));
 const shortDate=(value:string)=>value?`${value.slice(8,10)}/${value.slice(5,7)}`:'';
 return <View style={{gap:12}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:'700',color:colors.ink}}>Pilas de grava · Topografía</Text>
  <Text style={{color:colors.muted}}>Selecciona las pilas medidas. Pueden registrarse antes o después de su ejecución y en cualquier orden.</Text>
  {disabled?<Empty text="Tu rol necesita Editar en Mediciones de topografía por especialidad."/>:<>
  <Text style={{color:colors.ink}}>Fecha de medición (AAAA-MM-DD)</Text><TextInput accessibilityLabel="Fecha de medición" style={input} editable={!busy&&!pending&&ready} value={date} onChangeText={v=>{setDate(v);void persist(rows,v);}}/>
  {suggested.length>0&&<View style={{gap:8,padding:12,borderRadius:14,backgroundColor:colors.blueSoft}}>
   <Text style={{color:colors.ink,fontWeight:'700'}}>Ejecutadas sin mediciones: {suggested.length}</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{suggested.slice(0,12).map(({element:e,fecha})=><Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`Pila ${e.numero} ejecutada${fecha?` el ${shortDate(fecha)}`:''}, agregar a topografía`} disabled={busy||!ready} onPress={()=>void persist([newRow(e),...rows])} style={({pressed})=>({minHeight:44,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:colors.blue,backgroundColor:colors.surface,justifyContent:'center',opacity:pressed?.8:1})}><Text style={{color:colors.blue,fontWeight:'700'}}>+ {e.numero}{fecha?<Text style={{color:colors.muted,fontWeight:'400'}}> · {shortDate(fecha)}</Text>:null}</Text></Pressable>)}</View>
   {suggested.length>12&&<Text style={{color:colors.muted,fontSize:13}}>Se muestran las 12 más recientes. Las demás aparecen a medida que agregas, o búscalas abajo.</Text>}
   {suggested.length>1&&<JournalButton label={suggested.length>12?'Agregar estas 12':`Agregar todas (${suggested.length})`} disabled={busy||!ready} onPress={()=>void persist([...suggested.slice(0,12).map(x=>newRow(x.element)),...rows])}/>}
  </View>}
  <SearchField value={search} onChangeText={setSearch} placeholder="Buscar número de pila o frente"/>
  {search.trim()&&<ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:200}}>{candidates.map((e:Row)=><Card key={e.id}><Text style={{color:colors.ink,fontWeight:'700'}}>Pila {e.numero} · {e.frente||'Sin frente'}</Text><Text style={{color:colors.muted}}>{e.sesion_id?'Ejecución registrada':'Ejecución pendiente'} · {e.topografia?.cota_inicial!=null&&e.topografia?.cota_inicial!==''?'Con mediciones':'Sin mediciones'}</Text><JournalButton label={'Agregar pila '+e.numero} disabled={busy||!ready} onPress={()=>{setSearch('');void persist([newRow(e),...rows]);}}/></Card>)}{!candidates.length&&<Text style={{color:colors.muted}}>No hay pilas disponibles para esta búsqueda.</Text>}</ScrollView>}
  <Text style={{color:colors.ink,fontWeight:'700'}}>Pilas seleccionadas: {rows.length}</Text>
  {pending&&<Text accessibilityRole="alert" style={{color:colors.muted}}>Guardado en este teléfono. Pendiente de sincronizar; se reintentará con conexión mientras esta pantalla esté abierta. No borres los datos de la app.</Text>}
  {rows.map(row=>{const e=elements.find(p=>p.id===row.element_id);return <TopographyPileCard key={row.element_id} row={row} element={e} locked={busy||!!row.request} canRemove={!busy&&ready&&!row.request} onChange={next=>void persist(rows.map(r=>r.element_id===row.element_id?next:r))} onRemove={()=>void persist(rows.filter(r=>r.element_id!==row.element_id))}/>;})}
  <JournalButton label={busy?'Guardando…':'Guardar jornada de topografía'} disabled={busy||!ready||!rows.length} onPress={()=>void save()}/>
  </>}{message&&<Text accessibilityRole="alert" style={{color:colors.ink}}>{message}</Text>}</View>;
}
