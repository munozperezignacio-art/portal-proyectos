import {useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {router} from 'expo-router';
import {supabase} from '@/lib/supabase';
import {canFillForms,canReadForms,downloadForms,formsFor,online} from '@/lib/formService';
import {specialtyOptions} from '@/lib/specialtyOptions.mjs';
import type {Profile} from '@/lib/types';
import {useTheme} from '@/theme/ThemeProvider';
import {Card,SearchField} from './ui';
import {SpecialtyJournal} from './SpecialtyJournal';
type Row=Record<string,any>;
export function SpecialtyAdvanceNavigator({profile,workId,parts,onSaved,initialOpen=false,quantityAction,onOpenChange}:{profile:Profile;workId:number;parts:Row[];onSaved:()=>void;initialOpen?:boolean;quantityAction?:import('react').ReactNode;onOpenChange?:(open:boolean)=>void}){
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
 const button=(label:string,fn:()=>void)=><Pressable accessibilityRole="button" disabled={busy} onPress={fn} style={{padding:14,borderRadius:12,backgroundColor:colors.primary,opacity:busy?.5:1}}><Text style={{color:colors.onPrimary,fontWeight:'700'}}>{label}</Text></Pressable>;
 const choose=async(a:Row)=>{if(a.mode!=='form'){setAction(a);return;}setBusy(true);setError('');try{let local=await formsFor(profile).read();if(!local.catalog.some((b:Row)=>b.form.id===a.formId)&&await online())local=await downloadForms(profile);const bundle=local.catalog.find((b:Row)=>b.form.id===a.formId),center=bundle?.centros.find((c:Row)=>Number(c.obra_id)===workId);if(!bundle?.mobile_snapshot||!center)throw new Error('Descarga este formulario con conexión para esta obra antes de completarlo.');const record=await formsFor(profile).start(bundle,{workId,workName:center.obra_nombre,centerId:center.id,specialtyContext:{workId,partida_id:part,tipo_id:a.id},specialtyLabel:`${selected.partida} · ${a.specialty} · ${a.name}`});router.push({pathname:'/registro-offline/[id]',params:{id:record.id}});}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 return <View style={{gap:12}}>{!active&&quantityAction}{!active&&options.length>0&&button('Avance por especialidad',()=>{onOpenChange?.(true);setOpen(true);setPart(0);setAction(null);})}{error&&<Text accessibilityRole="alert" style={{color:colors.muted}}>{error}</Text>}{active&&<>
 {button('Volver al resumen de avances',()=>{onOpenChange?.(false);setOpen(false);setAction(null);setPart(0);})}
 {!selected?<><Text accessibilityRole="header" style={{fontWeight:'700',fontSize:18,color:colors.ink}}>Seleccionar partida</Text><SearchField value={query} onChangeText={setQuery} placeholder="Buscar partida o especialidad"/>{options.filter((p:Row)=>`${p.partida} ${p.actions.map((a:Row)=>a.specialty).join(' ')}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))).map((p:Row)=><Card key={p.id} onPress={()=>setPart(Number(p.id))}><Text style={{color:colors.ink,fontWeight:'700'}}>{p.partida} · {p.unidad}</Text><Text style={{color:colors.muted}}>{[...new Set(p.actions.map((a:Row)=>a.specialty))].join(' · ')}</Text></Card>)}</>:<>
 <Text style={{color:colors.ink,fontWeight:'700'}}>{selected.partida} · {selected.unidad}</Text>{button('Cambiar partida',()=>{setPart(0);setAction(null);})}
 {!action?<><Text style={{color:colors.muted}}>Selecciona el tipo de registro</Text>{selected.actions.map((a:Row)=><View key={a.id}>{button(`${a.name} · ${a.specialty}`,()=>void choose(a))}</View>)}</>:<>{button('Cambiar tipo de registro',()=>setAction(null))}<SpecialtyJournal key={`${part}:${action.id}`} profile={profile} workId={workId} parts={parts.filter(p=>Number(p.id)===part)} onSaved={onSaved} initialOpen lockedPartId={part} initialMode={action.mode} embedded/></>}
 </>}
 </>}</View>;
}
