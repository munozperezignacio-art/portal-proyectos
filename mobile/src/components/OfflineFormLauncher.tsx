import {useEffect,useState} from 'react';
import {Text} from 'react-native';
import {router} from 'expo-router';
import {useAuth} from '@/auth/AuthProvider';
import {Card,Empty,ErrorBox,Header,Loading,Screen} from './ui';
import {useTheme} from '@/theme/ThemeProvider';
import {canFillForms,canReadForms,downloadForms,formsFor} from '@/lib/formService';
type Row=Record<string,any>;
export function OfflineFormLauncher({formId}:{formId:string}){
 const {profile}=useAuth(),{colors}=useTheme();const [bundle,setBundle]=useState<Row|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 useEffect(()=>{let alive=true;void(async()=>{try{if(!profile||!canReadForms(profile))throw new Error('No tienes acceso a formularios.');const store=formsFor(profile);const local=await store.read();if(alive)setBundle(local.catalog.find((b:Row)=>String(b.form.id)===formId)||null);const data=await downloadForms(profile);if(alive)setBundle(data.catalog.find((b:Row)=>String(b.form.id)===formId)||null);}catch(e:any){if(alive)setError(e.message);}finally{if(alive)setBusy(false);}})();return()=>{alive=false;};},[profile,formId]);
 const start=async(center:Row)=>{if(!profile||!bundle||busy)return;setBusy(true);try{if(!canFillForms(profile)||!bundle.mobile_snapshot)throw new Error('Este formulario no está habilitado para completar sin conexión.');const r=await formsFor(profile).start(bundle,{workId:center.obra_id,workName:center.obra_nombre,centerId:center.id});router.replace({pathname:'/registro-offline/[id]',params:{id:r.id}});}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 return <Screen><Header title={bundle?.form.titulo||'Formulario'} subtitle="Selecciona la obra del registro" icon="clipboard-outline"/><ErrorBox text={error}/>{busy&&<Loading/>}{bundle?.centros.filter((c:Row)=>c.obra_id).map((c:Row)=><Card key={c.id} onPress={!busy&&bundle.mobile_snapshot&&canFillForms(profile)?()=>void start(c):undefined}><Text style={{color:colors.ink,fontWeight:'700'}}>{c.obra_nombre}</Text><Text style={{color:colors.muted}}>{bundle.mobile_snapshot?'Completar formulario · disponible sin conexión':'Requiere su flujo específico o habilitación del servicio'}</Text></Card>)}{!busy&&!bundle&&<Empty text="Abre este formulario con conexión para descargarlo primero."/>}</Screen>;
}
