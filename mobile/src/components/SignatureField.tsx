import {useLayoutEffect,useRef,useState} from 'react';
import {StyleSheet,Text,View} from 'react-native';
import SignatureCanvas,{type SignatureViewRef} from 'react-native-signature-canvas';
import {useTheme} from '@/theme/ThemeProvider';
import {signatureCss} from '@/lib/signaturePad.mjs';

/** Firma con el dedo dentro de un formulario con desplazamiento. Se guarda al levantar el dedo. */
export function SignatureField({value,onChange}:{value?:string;onChange:(value:string)=>void}){
 const {colors}=useTheme(),pad=useRef<SignatureViewRef>(null);
 const current=typeof value==='string'?value:'',own=useRef(current);
 const [initial,setInitial]=useState({key:0,data:current});
 // Si la firma cambia desde afuera (por ejemplo, al quitar otro registro de la lista),
 // se vuelve a cargar el cuadro para no mostrar la firma de otra persona.
 useLayoutEffect(()=>{if(current===own.current)return;own.current=current;setInitial(previous=>({key:previous.key+1,data:current}));},[current]);
 const emit=(next:string)=>{own.current=next;onChange(next);};
 return <View style={styles.box}>
  <View style={styles.pad}>
   {/* nestedScrollEnabled evita que la pantalla se desplace y corte el trazo en Android. */}
   <SignatureCanvas key={initial.key} ref={pad} nestedScrollEnabled dataURL={initial.data} onEnd={()=>pad.current?.readSignature()} onOK={emit} onEmpty={()=>emit('')} onClear={()=>emit('')} descriptionText="Firma con el dedo en el recuadro" clearText="Limpiar" webStyle={signatureCss}/>
  </View>
  <Text accessibilityLiveRegion="polite" style={[styles.status,{color:current?colors.green:colors.muted}]}>{current?'Firma capturada':'Sin firma'}</Text>
 </View>;
}
const styles=StyleSheet.create({box:{gap:6},pad:{height:300},status:{fontSize:13,fontWeight:'600',textAlign:'center'}});
