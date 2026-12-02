import {supabase} from '../supabaseClient';
export async function workQrRequest(body){
 const {data,error}=await supabase.functions.invoke('formulario-publico',{body});
 if(error){let message;try{message=(await error.context.json()).error;}catch{/* Network failures have no JSON body. */}throw new Error(message||'No se pudo conectar. Intenta nuevamente.');}
 if(data?.error)throw new Error(data.error);return data;
}
