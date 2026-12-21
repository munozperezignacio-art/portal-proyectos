import { useTheme } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import { can, canUse } from '@/lib/types';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Loading, Screen } from '@/components/ui';
import { View } from 'react-native';

export default function TabsLayout() {
  const {colors}=useTheme();

  const {session,profile,loading}=useAuth();
  const insets=useSafeAreaInsets();
  if(loading)return <Screen><Loading/></Screen>;
  if(!session)return <Redirect href="/login"/>;
  if(!profile)return <Screen><Loading/></Screen>;
  // El ícono activo va dentro de una pastilla: se distingue de un vistazo, también al sol.
  const icon=(on:keyof typeof Ionicons.glyphMap,off:keyof typeof Ionicons.glyphMap)=>function TabIcon({focused}:{focused:boolean}){return <View style={{width:64,height:32,borderRadius:16,alignItems:'center',justifyContent:'center',backgroundColor:focused?colors.selected:'transparent'}}><Ionicons name={focused?on:off} size={24} color={focused?colors.blue:colors.muted}/></View>;};
  return <Tabs screenOptions={{headerShown:false,tabBarActiveTintColor:colors.blue,tabBarInactiveTintColor:colors.muted,tabBarHideOnKeyboard:true,tabBarStyle:{height:80+insets.bottom,paddingTop:6,paddingBottom:insets.bottom+8,paddingHorizontal:4,borderTopWidth:1,borderTopColor:colors.line,backgroundColor:colors.surface,elevation:0},tabBarLabelStyle:{fontSize:12,lineHeight:16,fontWeight:'600',marginTop:4},tabBarIconStyle:{height:32,width:64}}}>
    <Tabs.Screen name="inicio" options={{title:'Inicio',tabBarIcon:icon('home','home-outline')}}/>
    <Tabs.Screen name="obras" options={{title:'Obras',href:canUse(profile,'obra')&&can(profile,'obras.ficha.ver')?undefined:null,tabBarIcon:icon('business','business-outline')}}/>
    <Tabs.Screen name="maquinaria" options={{title:'Equipos',href:canUse(profile,'maquinaria')&&can(profile,'maquinaria.inventario.ver')?undefined:null,tabBarIcon:icon('construct','construct-outline')}}/>
    <Tabs.Screen name="personal" options={{title:'Personal',href:canUse(profile,'rrhh')&&can(profile,'rrhh.personal.ver')?undefined:null,tabBarIcon:icon('people','people-outline')}}/>
    <Tabs.Screen name="formularios" options={{title:'Prevención',href:(canUse(profile,'formulario')||canUse(profile,'prevencion'))&&(can(profile,'formularios.formularios.ver')||can(profile,'prevencion.registros.ver'))?undefined:null,tabBarIcon:icon('shield-checkmark','shield-checkmark-outline')}}/>
  </Tabs>;
}
