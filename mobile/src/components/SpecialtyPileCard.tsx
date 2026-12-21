import {useState} from 'react';
import {Alert,Pressable,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTheme} from '@/theme/ThemeProvider';
import {hasPileComment,hasPileControl,pileControlIssue,pileExpanded,pileSummary} from '@/lib/pileRow.mjs';
import {crewChoiceNeeded,crewName} from '@/lib/pileCrew.mjs';
type Row=Record<string,any>;
const fields=[['paladas','Paladas'],['longitud','Longitud ejecutada m'],['longitud_perforacion','Longitud perforación m'],['profundidad','Profundidad m']];
const decimal=(value:string)=>value.replace(',','.');

// Íconos y paneles de BST/CST y comentario, compartidos por Ejecución y Topografía.
export function usePileExtras({row,numero,locked,set}:{row:Row;numero:string;locked:boolean;set:(key:string,value:string)=>void}){
 const {colors}=useTheme();
 const [panel,setPanel]=useState<''|'control'|'comment'>('');
 const control=hasPileControl(row),comment=hasPileComment(row),issue=pileControlIssue(row);
 const input={minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,paddingHorizontal:12,paddingVertical:10,fontSize:15,color:colors.ink,backgroundColor:colors.surface} as const;
 const icon=(kind:'control'|'comment',name:keyof typeof Ionicons.glyphMap,on:boolean,label:string)=>{
  const open=panel===kind;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label} · Pila ${numero}`} accessibilityState={{expanded:open}} hitSlop={6} onPress={()=>setPanel(open?'':kind)} style={({pressed})=>({width:44,height:44,borderRadius:12,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:open?colors.primary:on?colors.blue:colors.line,backgroundColor:open?colors.primary:on?colors.blueSoft:colors.surface,opacity:pressed?.8:1})}><Ionicons name={name} size={20} color={open?colors.onPrimary:on?colors.blue:colors.muted}/></Pressable>;
 };
 const icons=<>{icon('control','speedometer-outline',control,control?'Editar BST / CST':'Agregar BST / CST')}{icon('comment',comment?'chatbubble-ellipses':'chatbubble-outline',comment,comment?'Editar comentario':'Agregar comentario')}</>;
 const panels=<>
  {panel==='control'&&<View style={{gap:8,padding:12,borderRadius:12,backgroundColor:colors.soft}}>
   <Text style={{color:colors.ink,fontWeight:'700'}}>BST / CST</Text>
   <View style={{flexDirection:'row',gap:8}}>{['BST','CST'].map(type=>{const on=row.tipo_control===type;return <Pressable key={type} accessibilityRole="button" accessibilityState={{selected:on}} disabled={locked} onPress={()=>set('tipo_control',on?'':type)} style={{flex:1,minHeight:48,borderRadius:12,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:on?colors.primary:colors.line,backgroundColor:on?colors.primary:colors.surface}}><Text style={{fontWeight:'700',color:on?colors.onPrimary:colors.ink}}>{type}</Text></Pressable>;})}</View>
   {[['deformacion','Deformación (cm)'],['profundidad_control','Profundidad de control (m)']].map(([key,label])=><View key={key}><Text style={{color:colors.muted}}>{label}</Text><TextInput accessibilityLabel={`${label} · Pila ${numero}`} style={input} editable={!locked} keyboardType="decimal-pad" value={String(row[key]??'')} onChangeText={value=>set(key,decimal(value))}/></View>)}
   {issue?<Text style={{color:colors.muted,fontSize:13}}>{issue}</Text>:null}
  </View>}
  {panel==='comment'&&<View style={{gap:6}}><Text style={{color:colors.muted}}>Comentario de esta pila</Text><TextInput accessibilityLabel={`Comentario · Pila ${numero}`} multiline editable={!locked} style={[input,{minHeight:80,textAlignVertical:'top'}]} value={String(row.observaciones??'')} onChangeText={value=>set('observaciones',value)}/></View>}
 </>;
 return {icons,panels};
}

// Tarjeta de una pila en la jornada de ejecución. Al terminarla se pliega en una línea;
// los íconos abren BST/CST y el comentario propio de la pila.
export function SpecialtyPileCard({row,numero,volume,locked,onChange,onRemove,crews=[]}:{row:Row;numero:string;volume:string;locked:boolean;onChange:(next:Row)=>void;onRemove:()=>void;crews?:Row[]}){
 const {colors}=useTheme();
 const [override,setOverride]=useState<boolean|undefined>(undefined);
 const expanded=pileExpanded(row,override);
 const input={minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,paddingHorizontal:12,paddingVertical:10,fontSize:15,color:colors.ink,backgroundColor:colors.surface} as const;
 const set=(key:string,value:string)=>onChange({...row,[key]:value});
 const extras=usePileExtras({row,numero,locked,set});
 const action=(label:string,fn:()=>void,kind:'primary'|'done'|'plain')=><Pressable accessibilityRole="button" disabled={locked} onPress={fn} style={({pressed})=>({minHeight:48,paddingVertical:12,paddingHorizontal:14,borderRadius:13,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:locked?colors.line:kind==='primary'?colors.primary:kind==='done'?colors.success:colors.line,backgroundColor:locked?colors.soft:kind==='primary'?colors.primary:kind==='done'?colors.success:colors.surface,opacity:pressed?.8:1})}><Text style={{fontSize:14,fontWeight:'700',textAlign:'center',color:locked?colors.muted:kind==='plain'?colors.blue:colors.onPrimary}}>{label}</Text></Pressable>;
 return <View style={{borderWidth:1,borderColor:row.terminada?colors.success:colors.line,borderRadius:16,padding:14,gap:10,backgroundColor:colors.surface}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`Pila ${numero}. ${expanded?'Ocultar':'Ver'} detalle`} accessibilityState={{expanded}} onPress={()=>setOverride(!expanded)} style={{flex:1,minWidth:0,minHeight:44,flexDirection:'row',alignItems:'center',gap:8}}>
    <Ionicons name={row.terminada?'checkmark-circle':'ellipse-outline'} size={22} color={row.terminada?colors.success:colors.muted}/>
    <View style={{flex:1,minWidth:0}}><Text style={{color:colors.ink,fontWeight:'700',fontSize:16}}>Pila {numero}</Text>{!expanded&&<Text numberOfLines={1} style={{color:colors.muted,fontSize:13}}>{[crewChoiceNeeded(crews)?crewName(crews,row.cuadrilla_id)||'Sin cuadrilla':'',pileSummary(row,volume)].filter(Boolean).join(' · ')}</Text>}</View>
    <Ionicons name={expanded?'chevron-up':'chevron-down'} size={18} color={colors.muted}/>
   </Pressable>
   {extras.icons}
  </View>
  {extras.panels}
  {expanded&&<>
   {crewChoiceNeeded(crews)&&<View style={{gap:6}}><Text style={{color:colors.muted}}>Cuadrilla que la ejecuta</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{crews.map(c=>{const on=String(row.cuadrilla_id??'')===String(c.id);return <Pressable key={c.id} accessibilityRole="button" accessibilityState={{selected:on}} accessibilityLabel={`Cuadrilla ${c.nombre} · Pila ${numero}`} disabled={locked} onPress={()=>set('cuadrilla_id',String(c.id))} style={{minHeight:44,paddingHorizontal:14,borderRadius:12,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:on?colors.primary:colors.line,backgroundColor:on?colors.primary:colors.surface}}><Text style={{fontWeight:'700',color:on?colors.onPrimary:colors.ink}}>{c.nombre}</Text></Pressable>;})}</View>{row.terminada&&!row.cuadrilla_id?<Text style={{color:colors.red,fontSize:13}}>Elige la cuadrilla para poder cerrar la jornada.</Text>:null}</View>}
   {fields.map(([key,label])=><View key={key}><Text style={{color:colors.muted}}>{label}</Text><TextInput accessibilityLabel={label} style={input} editable={!locked} keyboardType="decimal-pad" value={String(row[key]??'')} onChangeText={value=>set(key,decimal(value))}/></View>)}
   <Text style={{color:colors.ink}}>Volumen: {volume||'Pendiente de balde o paladas'}</Text>
   {action(row.terminada?'Terminada ✓ · tocar para reabrir':'Marcar terminada',()=>{onChange({...row,terminada:!row.terminada});setOverride(undefined);},row.terminada?'done':'primary')}
   {action('Quitar pila',()=>Alert.alert('¿Quitar esta pila?','Seguirá disponible en el catálogo.',[{text:'Volver',style:'cancel'},{text:'Quitar',style:'destructive',onPress:onRemove}]),'plain')}
  </>}
 </View>;
}
