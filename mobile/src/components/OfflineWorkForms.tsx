import {useCallback,useEffect,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {router,useFocusEffect} from 'expo-router';
import {Badge,Card,Empty,ErrorBox,Loading,SearchField,Segments} from './ui';
import {useTheme} from '@/theme/ThemeProvider';
import {canAccessWork,type Profile} from '@/lib/types';
import {canReadForms,canFillForms,downloadForms,formsFor,online} from '@/lib/formService';
import {formSection} from '@/lib/offlineForms.mjs';
type Row=Record<string,any>;
export function OfflineWorkForms({profile,workId,workName,section='operacionales'}:{profile:Profile;workId:number;workName:string;section?:string}){
 const {colors}=useTheme(),store=formsFor(profile);
 const [data,setData]=useState<Row>({catalog:[],records:[]}),[tab,setTab]=useState('forms'),[query,setQuery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[connected,setConnected]=useState(true);
 const allowed=canReadForms(profile)&&canAccessWork(profile,workName);
 const refresh=useCallback(async(download=false)=>{setBusy(true);setError('');try{if(!allowed)throw new Error('No tienes acceso a los formularios de esta obra.');setData(await store.read());setConnected(await online());if(download){await downloadForms(profile);await store.sync();setData(await store.read());}}catch(e:any){setError(e.message);}finally{setBusy(false);}},[allowed,profile,store]);
 useEffect(()=>{void refresh(true);},[refresh]);
 useFocusEffect(useCallback(()=>{void refresh();},[refresh]));
 const title=section==='prevencion'?'Formularios de Prevención':'Registros operacionales';
 const catalog=data.catalog.filter((b:Row)=>formSection(b.form)===section&&b.centros.some((c:Row)=>Number(c.obra_id)===workId)&&`${b.form.titulo} ${b.form.codigo||''}`.toLowerCase().includes(query.toLowerCase()));
 const records=data.records.filter((r:Row)=>Number(r.context.workId)===workId&&formSection(r.bundle.form)===section&&r.status===tab);
 const button=(label:string,fn:()=>void,disabled=false)=><Pressable accessibilityRole="button" disabled={disabled||busy} onPress={fn} style={{padding:14,borderRadius:12,backgroundColor:colors.primary,opacity:disabled||busy?.5:1}}><Text style={{color:colors.onPrimary,fontWeight:'700'}}>{label}</Text></Pressable>;
 const start=async(bundle:Row)=>{setBusy(true);try{const center=bundle.centros.find((c:Row)=>Number(c.obra_id)===workId);const record=await store.start(bundle,{workId,workName,centerId:center.id});router.push({pathname:'/registro-offline/[id]',params:{id:record.id}});}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 if(!allowed)return <Empty text="Sin permiso para consultar los formularios de esta obra."/>;
 return <View style={{gap:12}}><Text accessibilityRole="header" style={{color:colors.ink,fontWeight:'700',fontSize:20}}>{title}</Text><Badge tone={connected?'green':'amber'}>{connected?'Con conexión':'Sin conexión · datos de este teléfono'}</Badge><Segments value={tab} onChange={setTab} options={[{key:'forms',label:'Formularios'},{key:'draft',label:'Borradores'},{key:'pending',label:'Pendientes'},{key:'sent',label:'Enviados'}]}/><ErrorBox text={error}/>
 {tab==='forms'?<><SearchField value={query} onChangeText={setQuery} placeholder="Buscar formulario"/>{catalog.map((bundle:Row)=><Card key={bundle.form.id}><Text style={{fontWeight:'700',color:colors.ink}}>{bundle.form.titulo}</Text><Text style={{color:colors.muted}}>Rev. {bundle.form.revision||0} · {bundle.form.categoria}</Text><Badge tone={bundle.mobile_snapshot?"green":"amber"}>{bundle.mobile_snapshot?"Disponible sin conexión":"Servicio pendiente"}</Badge>{button('Completar formulario',()=>void start(bundle),!canFillForms(profile)||!bundle.mobile_snapshot)}{!bundle.mobile_snapshot&&<Text style={{color:colors.muted}}>Pendiente de habilitación del servicio sin conexión.</Text>}</Card>)}{!busy&&!catalog.length&&<Empty text="No hay formularios descargados para esta sección y obra. Sincroniza con conexión para obtener los nuevos."/>}</>:<>{records.map((r:Row)=><Card key={r.id} onPress={()=>router.push({pathname:'/registro-offline/[id]',params:{id:r.id}})}><Text style={{fontWeight:'700',color:colors.ink}}>{r.bundle.form.titulo}</Text><Text style={{color:colors.muted}}>{new Date(r.createdAt).toLocaleString('es-CL')}</Text><Badge tone={r.status==='sent'?'green':'amber'}>{r.status==='sent'?'Enviado':r.status==='draft'?'Borrador':'Pendiente de envío'}</Badge>{r.error&&<Text style={{color:colors.muted}}>{r.error}</Text>}<Text style={{color:colors.blue}}>Ver registro →</Text></Card>)}{!records.length&&<Empty text="No hay registros en este estado en el teléfono."/>}</>}
 {busy&&<Loading/>}{button('Sincronizar ahora',()=>void refresh(true))}<Text style={{color:colors.muted}}>Los formularios nuevos se descargan al sincronizar. Los borradores no se envían hasta pulsar Finalizar. Conserva los datos de la app hasta confirmar el envío.</Text></View>;
}
