import {useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {router} from 'expo-router';
import {supabase} from '@/lib/supabase';
import {canFillForms,canReadForms,downloadForms,formsFor,online} from '@/lib/formService';
import {specialtyOptions} from '@/lib/specialtyOptions.mjs';
import type {Profile} from '@/lib/types';
import {useTheme} from '@/theme/ThemeProvider';
import {ActionButton,Card,SearchField} from './ui';
import {SpecialtyJournal} from './SpecialtyJournal';
type Row=Record<string,any>;
export function SpecialtyAdvanceNavigator({profile,workId,parts,onSaved,initialOpen=false,renderQuantityAction,onOpenChange}:{profile:Profile;workId:number;parts:Row[];onSaved:()=>void;initialOpen?:boolean;renderQuantityAction?:(api:{pileParts:Set<string>;closedDays:Set<string>;openPile:(partId:number)=>void})=>import('react').ReactNode;onOpenChange?:(open:boolean)=>void}){
 const {colors}=useTheme();const [state,setState]=useState<Row>({}),[open,setOpen]=useState(initialOpen),[part,setPart]=useState(0),[action,setAction]=useState<Row|null>(null),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const cache=`obraxis:specialty:navigation:${profile.empresa}:${profile.auth_user_id||profile.id}:${workId}`;
 useEffect(()=>{let alive=true;(async()=>{try{
  const stored=await AsyncStorage.getItem(cache);if(stored&&alive)setState(JSON.parse(stored));
  if(!await online()){if(!stored)throw new Error('Abre esta obra con conexión para descargar sus especialidades.');return;}
  const [p,r]=await Promise.all([supabase.rpc('specialty_api',{p_work:workId,p_action:'state',p_data:{}}),supabase.rpc('specialty_registration_api',{p_work:workId,p_action:'state',p_data:{}})]);
  if(p.error)throw p.error;if(r.error)throw r.error;
  const next={...p.data,types:r.data.types||[]};await AsyncStorage.setItem(cache,JSON.stringify(next));
  await AsyncStorage.setItem(`obraxis:specialty:catalog:${profile.empresa}:${profile.auth_user_id||profile.id}:${workId}`,JSON.stringify(p.data));
  if(alive)setState(next);
  if(next.types.length&&canReadForms(profile))await downloadForms(profile);
 }catch(e:any){if(alive)setError(e.message);}})();return()=>{alive=false;};},[cache,profile,workId]);
 const types=(state.types||[]).map((t:Row)=>({...t,allowed:t.allowed&&canFillForms(profile)&&canReadForms(profile)}));
 const options=specialtyOptions(parts,state.settings,types,state),selected=options.find((p:Row)=>Number(p.id)===part),active=open&&options.length>0;
 useEffect(()=>{onOpenChange?.(active);},[active,onOpenChange]);
 // Partidas que también se pueden registrar pila por pila: "Registrar avance" ofrece este camino como opción.
 const pileParts=new Set<string>(options.filter((p:Row)=>p.actions.some((a:Row)=>a.id==='execution')).map((p:Row)=>String(p.id)));
 // Jornadas ya cerradas ("partida:fecha"): su avance está sumado, así que ese día no se informa otra cantidad.
 // Una jornada cerrada sin cuadrilla cubre el día completo; una de cuadrilla, solo a esa cuadrilla.
 const closedDays=new Set<string>((state.sessions||[]).filter((x:Row)=>x.estado&&x.estado!=='abierta').map((x:Row)=>`${x.partida_id}:${String(x.fecha).slice(0,10)}${x.cuadrilla_id?`:${x.cuadrilla_id}`:''}`));
 const openPile=(partId:number)=>{const target=options.find((p:Row)=>Number(p.id)===Number(partId));if(!target)return;onOpenChange?.(true);setOpen(true);setPart(Number(partId));setAction(target.actions.find((a:Row)=>a.id==='execution')||null);};
 const close=()=>{onOpenChange?.(false);setOpen(false);setAction(null);setPart(0);};
 const choose=async(a:Row)=>{if(a.mode!=='form'){setAction(a);return;}setBusy(true);setError('');try{let local=await formsFor(profile).read();if(!local.catalog.some((b:Row)=>b.form.id===a.formId)&&await online())local=await downloadForms(profile);const bundle=local.catalog.find((b:Row)=>b.form.id===a.formId),center=bundle?.centros.find((c:Row)=>Number(c.obra_id)===workId);if(!bundle?.mobile_snapshot||!center)throw new Error('Descarga este formulario con conexión para esta obra antes de completarlo.');const record=await formsFor(profile).start(bundle,{workId,workName:center.obra_nombre,centerId:center.id,specialtyContext:{workId,partida_id:part,tipo_id:a.id},specialtyLabel:`${selected.partida} · ${a.specialty} · ${a.name}`});router.push({pathname:'/registro-offline/[id]',params:{id:record.id}});}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 const step=!selected?1:!action?2:3;
 const look=(a:Row):{icon:keyof typeof Ionicons.glyphMap;title:string;detail:string}=>a.mode==='journal'?{icon:'layers-outline',title:'Ejecución de pilas',detail:'Pilas hechas en la jornada. Al cerrar, suma al avance y marca el plano.'}:a.mode==='topography'?{icon:'locate-outline',title:'Topografía',detail:'Cotas y replanteo de cada pila.'}:{icon:'document-text-outline',title:a.name,detail:`Formulario de ${a.specialty}.`};
 const link=(label:string,fn:()=>void)=><Pressable accessibilityRole="button" disabled={busy} onPress={fn} hitSlop={8} style={{minHeight:44,justifyContent:'center',paddingHorizontal:4}}><Text style={{color:colors.blue,fontWeight:'700',fontSize:13}}>{label}</Text></Pressable>;
 const summary=(label:string,value:string,change:()=>void)=><View style={{flexDirection:'row',alignItems:'center',gap:10,padding:14,borderRadius:14,backgroundColor:colors.blueSoft}}><View style={{flex:1,minWidth:0}}><Text style={{fontSize:12,fontWeight:'700',letterSpacing:.6,color:colors.muted}}>{label}</Text><Text style={{fontSize:15,fontWeight:'700',color:colors.ink,marginTop:2}}>{value}</Text></View>{link('Cambiar',change)}</View>;
 return <View style={{gap:12}}>{!active&&renderQuantityAction?.({pileParts,closedDays,openPile})}{!active&&options.length>0&&<ActionButton tone="plain" icon="git-network-outline" label="Avance por especialidad" detail="Pila por pila durante el día, topografía y otros" onPress={()=>{onOpenChange?.(true);setOpen(true);setPart(0);setAction(null);}}/>}{error&&<Text accessibilityRole="alert" style={{color:colors.muted,fontSize:13,lineHeight:18}}>{error}</Text>}{active&&<>
 <Pressable accessibilityRole="button" onPress={close} style={{flexDirection:'row',alignItems:'center',gap:7,minHeight:44}}><Ionicons name="arrow-back" size={20} color={colors.ink}/><Text style={{fontSize:13,fontWeight:'600',color:colors.ink}}>Volver al avance de la obra</Text></Pressable>
 <Text accessibilityRole="header" style={{fontWeight:'700',fontSize:20,color:colors.ink}}>Avance por especialidad</Text>
 <View accessible accessibilityLabel={`Paso ${step} de 3`} style={{flexDirection:'row',alignItems:'center',gap:6}}>{['Partida','Tipo','Registro'].map((label,index)=>{const n=index+1,done=n<step,on=n===step;return <View key={label} style={{flex:1,flexDirection:'row',alignItems:'center',gap:6}}><View style={{width:26,height:26,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:done?colors.success:on?colors.primary:colors.track}}>{done?<Ionicons name="checkmark" size={15} color={colors.onPrimary}/>:<Text style={{fontSize:12,fontWeight:'700',color:on?colors.onPrimary:colors.muted}}>{n}</Text>}</View><Text numberOfLines={1} style={{flexShrink:1,fontSize:13,fontWeight:on?'700':'500',color:on||done?colors.ink:colors.muted}}>{label}</Text></View>;})}</View>
 {!selected?<><SearchField value={query} onChangeText={setQuery} placeholder="Buscar partida o especialidad"/>{options.filter((p:Row)=>`${p.partida} ${p.actions.map((a:Row)=>a.specialty).join(' ')}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))).map((p:Row)=><Card key={p.id} onPress={()=>setPart(Number(p.id))}><View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{flex:1,minWidth:0}}><Text style={{color:colors.ink,fontWeight:'700',fontSize:15,lineHeight:21}}>{p.partida}</Text><Text style={{color:colors.muted,fontSize:13,marginTop:3}}>{p.unidad} · {[...new Set(p.actions.map((a:Row)=>a.specialty))].join(' · ')}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted}/></View></Card>)}</>:<>
 {summary('PARTIDA',`${selected.partida} · ${selected.unidad}`,()=>{setPart(0);setAction(null);})}
 {!action?<><Text accessibilityRole="header" style={{color:colors.ink,fontWeight:'700',fontSize:15}}>¿Qué vas a registrar?</Text>{selected.actions.map((a:Row)=>{const v=look(a);return <ActionButton key={a.id} tone="plain" icon={v.icon} label={v.title} detail={v.detail} disabled={busy} onPress={()=>void choose(a)}/>;})}</>:<>{summary('TIPO DE REGISTRO',look(action).title,()=>setAction(null))}<SpecialtyJournal key={`${part}:${action.id}`} profile={profile} workId={workId} parts={parts.filter(p=>Number(p.id)===part)} onSaved={onSaved} initialOpen lockedPartId={part} initialMode={action.mode} embedded/></>}
 </>}
 </>}</View>;
}
