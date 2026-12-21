import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { shadow } from '@/lib/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BuildVersion } from '@/components/BuildVersion';
export default function Login(){
  const {colors}=useTheme();
  const s=useThemedStyles(createStyles);
const{signIn}=useAuth();const[u,setU]=useState('');const[e,setE]=useState('');const[p,setP]=useState('');const[busy,setBusy]=useState(false);const[error,setError]=useState('');const[show,setShow]=useState(false);const insets=useSafeAreaInsets();const submit=async()=>{setBusy(true);setError('');try{await signIn(u,e,p);router.replace('/inicio')}catch(x){setError(x instanceof Error?x.message:'No fue posible ingresar.')}finally{setBusy(false)}};return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.root}><ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
  <View style={[s.top,{paddingTop:insets.top+36}]}><View style={s.mark}><Text style={s.ox}>OX</Text></View><Text style={s.name}>OBRAXIS</Text><Text style={s.tag}>Terreno</Text><Text style={s.lead}>Avance, equipos y personal de tu obra, también sin señal.</Text></View>
  <View style={s.card}><Text accessibilityRole="header" style={s.title}>Ingresar</Text><Text style={s.sub}>Usa las mismas credenciales de la plataforma web.</Text>{error?<View accessibilityRole="alert" style={s.error}><Ionicons name="alert-circle-outline" size={18} color={colors.red}/><Text style={s.errorText}>{error}</Text></View>:null}
    <Field label="Usuario" icon="person-outline" placeholder="Tu usuario" value={u} onChangeText={setU} returnKeyType="next"/>
    <Field label="Empresa" icon="business-outline" placeholder="Nombre de la empresa" value={e} onChangeText={setE} returnKeyType="next"/>
    <Field label="Contraseña" icon="lock-closed-outline" placeholder="Tu contraseña" value={p} onChangeText={setP} secureTextEntry={!show} returnKeyType="go" onSubmitEditing={()=>{if(!busy&&u&&e&&p)void submit();}} trailing={<Pressable accessibilityRole="button" accessibilityLabel={show?'Ocultar contraseña':'Mostrar contraseña'} onPress={()=>setShow(v=>!v)} style={s.eye}><Ionicons name={show?'eye-off-outline':'eye-outline'} size={21} color={colors.muted}/></Pressable>}/>
    <Pressable accessibilityRole="button" disabled={busy||!u||!e||!p} onPress={submit} style={[s.button,(busy||!u||!e||!p)&&{opacity:.5}]}>{busy?<ActivityIndicator color={colors.onPrimary}/>:<><Text style={s.buttonText}>Ingresar</Text><Ionicons name="arrow-forward" size={19} color={colors.onPrimary}/></>}</Pressable>
  </View>
  <BuildVersion/>
</ScrollView></KeyboardAvoidingView>}
function Field({label,icon,trailing,...props}:any){
  const {colors}=useTheme();
  const s=useThemedStyles(createStyles);
return <View style={s.group}><Text style={s.label}>{label}</Text><View style={s.field}><Ionicons name={icon} size={20} color={colors.muted}/><TextInput {...props} accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} placeholderTextColor={colors.muted} style={s.input}/>{trailing}</View></View>}
const createStyles = (colors: ThemeColors) => StyleSheet.create({root:{flex:1,backgroundColor:colors.soft},scroll:{flexGrow:1,paddingBottom:28},top:{backgroundColor:colors.navy,alignItems:'center',paddingHorizontal:28,paddingBottom:64,borderBottomLeftRadius:32,borderBottomRightRadius:32},mark:{width:72,height:72,borderRadius:22,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},ox:{fontSize:28,fontWeight:'700',color:'#C65D12'},name:{fontSize:24,fontWeight:'700',letterSpacing:4,color:'#FFFFFF',marginTop:16},tag:{fontSize:13,fontWeight:'600',letterSpacing:2,color:'#FDBA74',marginTop:4,textTransform:'uppercase'},lead:{fontSize:14,lineHeight:21,color:'#DBE4F5',textAlign:'center',marginTop:12,maxWidth:300},card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.line,borderRadius:22,padding:22,gap:14,marginHorizontal:20,marginTop:-40,marginBottom:8,width:'auto',maxWidth:520,alignSelf:'stretch',...shadow},title:{fontSize:24,fontWeight:'700',color:colors.ink},sub:{fontSize:13,lineHeight:19,color:colors.muted,marginTop:-8},error:{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:colors.redSoft,padding:12,borderRadius:12},errorText:{flex:1,fontSize:13,lineHeight:18,color:colors.red},group:{gap:6},label:{fontSize:13,fontWeight:'600',color:colors.ink},field:{height:56,borderWidth:1,borderColor:colors.line,borderRadius:14,paddingLeft:14,paddingRight:6,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:colors.soft},input:{flex:1,minWidth:0,fontSize:16,color:colors.ink},eye:{width:44,height:44,alignItems:'center',justifyContent:'center'},button:{height:56,borderRadius:16,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,marginTop:6},buttonText:{color:colors.onPrimary,fontWeight:'700',fontSize:16}});
