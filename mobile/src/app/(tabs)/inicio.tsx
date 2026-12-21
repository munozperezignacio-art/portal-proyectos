import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/AuthProvider';
import { OfflineNote, Ring, Screen } from '@/components/ui';
import { attentionItems, daySummary, gapLabel, pickActiveWork } from '@/lib/homeSummary.mjs';
import { localToday } from '@/lib/statisticsDashboard';
import { loadWorkData, loadWorks, readSavedWork, rememberActiveWork, savedActiveWork, savedAtLabel, upcomingMaintenance, type WorkData } from '@/lib/workData';
import { lastClosedBusinessDay, productionMetrics } from '@/lib/workStatistics';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { UpdateRecommendation, UpdateSettings } from '@/components/AppUpdates';
import { useAppUpdates } from '@/lib/useAppUpdates';
import { BuildVersion } from '@/components/BuildVersion';
import { TodayStatus } from '@/components/TodayStatus';
import { MyCompliance } from '@/components/MyCompliance';

import { can, canUse } from '@/lib/types';
import { fetchNotificationInbox } from '@/lib/notifications';

type Row = Record<string, any>;
const modules = [
  ['Obras', 'Avances y asistencia', 'business-outline', '/obras', 'obra'],
  ['Equipos', 'Flota y mantenciones', 'construct-outline', '/maquinaria', 'maquinaria'],
  ['Combustibles', 'Asignar mis cargas pendientes', 'water-outline', '/combustibles', 'combustibles'],
  ['Personal', 'Personas y asignaciones', 'people-outline', '/personal', 'rrhh'],
  ['Prevención', 'Formularios y manuales', 'shield-checkmark-outline', '/formularios', 'formulario'],
] as const;

export default function Home() {
  const updates=useAppUpdates();
  const {colors}=useTheme();
  const s=useThemedStyles(createStyles);

  const { profile, signOut, biometricAvailable, biometricEnabled, biometricOfferPending, setBiometricEnabled, dismissBiometricOffer } = useAuth();
  const insets = useSafeAreaInsets(); const [menu, setMenu] = useState(false); const prompted = useRef(false);
  const [unread, setUnread] = useState(0);
  const ownerId = profile?.auth_user_id;
  const company = profile?.empresa;
  const ownerKey = ownerId && company ? JSON.stringify([company, ownerId]) : null;
  const [fuelOwner, setFuelOwner] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    let live = true;
    setFuelOwner(null);
    if (ownerKey && ownerId && company === 'EMINSG') {
      void (async () => {
        try {
          const {data,error} = await supabase.from('enex_owners').select('vehicle').eq('empresa', company).eq('owner_id', ownerId).limit(1);
          if (live && !error && data?.length) setFuelOwner(ownerKey);
        } catch { /* Sin asignación verificada, no mostrar el acceso. */ }
      })();
    }
    return () => { live = false; };
  }, [ownerKey, ownerId, company]));
  const visible = (module:string) => module==='combustibles' ? Boolean(ownerKey && fuelOwner === ownerKey) : module === 'obra' ? canUse(profile, 'obra') && can(profile, 'obras.ficha.ver') : module === 'maquinaria' ? canUse(profile, module) && can(profile, 'maquinaria.inventario.ver') : module === 'rrhh' ? canUse(profile, module) && can(profile, 'rrhh.personal.ver') : (canUse(profile, 'formulario') || canUse(profile, 'prevencion')) && (can(profile, 'formularios.formularios.ver') || can(profile, 'prevencion.registros.ver'));
  const toggle = async (value:boolean) => {
    const ok = await setBiometricEnabled(value);
    if (!ok) Alert.alert('Biometría no disponible', 'Configura huella, rostro o un bloqueo seguro en tu teléfono e intenta nuevamente.');
  };
  useEffect(() => {
    if (!biometricOfferPending || prompted.current) return;
    prompted.current = true;
    Alert.alert('¿Activar acceso biométrico?', 'Podrás abrir tu sesión guardada con la huella o seguridad configurada en este teléfono.', [
      { text: 'Ahora no', style: 'cancel', onPress: () => void dismissBiometricOffer() },
      { text: 'Activar', onPress: () => void setBiometricEnabled(true) },
    ]);
  }, [biometricOfferPending, dismissBiometricOffer, setBiometricEnabled]);
  useFocusEffect(useCallback(() => { if (profile) void fetchNotificationInbox(profile.id).then(rows => setUnread(rows.filter(row => !row.leida_at).length)).catch(() => undefined); }, [profile]));
  // Obra activa: la última que la persona abrió o eligió. Se muestra primero la copia guardada y luego se actualiza.
  const seesWorks = canUse(profile, 'obra') && can(profile, 'obras.ficha.ver');
  const [works, setWorks] = useState<Row[]>([]); const [activeId, setActiveId] = useState<string | null>(null);
  const [work, setWork] = useState<{ data: WorkData; savedAt: string | null; offline: boolean } | null>(null);
  const [picker, setPicker] = useState(false); const [loadingWork, setLoadingWork] = useState(false);
  const showWork = useCallback(async (id: string) => {
    if (!profile) return;
    setLoadingWork(true);
    try {
      const saved = await readSavedWork(profile, id).catch(() => null);
      if (saved) setWork({ ...saved, offline: true });
      setWork(await loadWorkData(profile, id));
    } catch { /* Sin conexión y sin copia: la portada sigue mostrando los accesos. */ } finally { setLoadingWork(false); }
  }, [profile]);
  useFocusEffect(useCallback(() => {
    if (!profile || !seesWorks) return;
    let live = true;
    void (async () => {
      try {
        const list = await loadWorks(profile); if (!live) return;
        const chosen = pickActiveWork(list, await savedActiveWork(profile)); if (!live) return;
        setWorks(list); setActiveId(chosen ? String(chosen.id) : null);
        if (chosen) await showWork(String(chosen.id)); else setWork(null);
      } catch { /* La lista de obras se reintenta al volver a Inicio. */ }
    })();
    return () => { live = false; };
  }, [profile, seesWorks, showWork]));
  const active = works.find(item => String(item.id) === activeId) || null;
  const current = work && String(work.data.work?.id) === activeId ? work : null;
  const metrics = useMemo(() => current ? productionMetrics(current.data.parts, current.data.adv, localToday(), lastClosedBusinessDay(localToday())) : null, [current]);
  const upcoming = useMemo(() => current ? upcomingMaintenance(current.data.equip) : [], [current]);
  const summary = useMemo(() => daySummary(current?.data, metrics, localToday()), [current, metrics]);
  const access = { avance: can(profile, 'obras.avances.ver'), equipos: can(profile, 'obras.maquinaria.ver'), asistencia: can(profile, 'obras.personal.ver') };
  const attention = current ? attentionItems(summary, upcoming, access) : [];
  const hasBase = !!metrics?.detail.some((part: Row) => part.budget > 0);
  const hasPlan = hasBase && !!metrics?.detail.some((part: Row) => part.fecha_inicio);
  const openWork = (params: Record<string, string> = {}) => { if (active) router.push({ pathname: '/obra/[id]', params: { id: String(active.id), nombre: active.nombre, ...params } }); };
  const choose = (item: Row) => { setPicker(false); setActiveId(String(item.id)); setWork(null); if (profile) void rememberActiveWork(profile, item.id); void showWork(String(item.id)); };
  const quick = [
    can(profile, 'obras.avances.crear') && { label: 'Avance', icon: 'add-circle-outline', params: { seccion: 'avance', accion: 'registrar' } },
    access.avance && { label: 'Reporte del día', icon: 'logo-whatsapp', params: { seccion: 'avance', accion: 'reporte' } },
    access.asistencia && { label: 'Asistencia', icon: 'people-outline', params: { seccion: 'asistencia' } },
    access.equipos && { label: 'Equipos', icon: 'construct-outline', params: { seccion: 'equipos' } },
  ].filter(Boolean) as { label: string; icon: keyof typeof Ionicons.glyphMap; params: Record<string, string> }[];
  const initials = String(profile?.nombre || profile?.usuario || '?').trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toLocaleUpperCase('es-CL') || '').join('');
  const tones = { red: [colors.redSoft, colors.red], amber: [colors.amberSoft, colors.amber], blue: [colors.blueSoft, colors.blue] } as const;
  const links = [...modules.filter(item => item[4] !== 'obra' && visible(item[4])).map(item => ({ title: item[0], text: item[1], icon: item[2] as keyof typeof Ionicons.glyphMap, route: item[3] as string })), { title: 'Mis solicitudes', text: 'Recursos, respuestas y seguimiento', icon: 'mail-open-outline' as keyof typeof Ionicons.glyphMap, route: '/solicitudes' }];
  return <Screen>
    <View style={s.brandRow}>
      <View style={s.flex}><Text style={s.brand} numberOfLines={1}>{profile?.empresa} · {profile?.cargo || profile?.rol || 'Usuario'}</Text><Text accessibilityRole="header" style={s.greeting} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>Hola, {String(profile?.nombre || profile?.usuario || '').split(' ')[0]}</Text></View>
      <View style={s.headerActions}>
        <Pressable accessibilityRole="button" accessibilityLabel={unread ? `Abrir notificaciones. ${unread} sin leer` : 'Abrir notificaciones'} onPress={() => router.push('/notificaciones')} style={s.menuButton}><Ionicons name="notifications-outline" size={22} color={colors.ink}/>{unread>0&&<View style={s.badge}><Text style={s.badgeText}>{unread>9?'9+':unread}</Text></View>}</Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir mi cuenta" onPress={() => setMenu(true)} style={s.avatar}><Text style={s.avatarText}>{initials}</Text></Pressable>
      </View>
    </View>
    {seesWorks && active ? <View style={s.hero}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${active.nombre}`} onPress={() => openWork()} style={s.heroTop}>
        <Ring value={summary.progress} size={84} stroke={9} color={colors.orange} track="rgba(255,255,255,.22)"><Text style={s.heroPct}>{!current ? '…' : hasBase ? `${Math.round(summary.progress)}%` : '—'}</Text></Ring>
        <View style={s.flex}><Text style={s.heroLabel}>TU OBRA DE HOY</Text><Text style={s.heroName} numberOfLines={2}>{active.nombre}</Text><Text style={s.heroMeta}>{!current ? (loadingWork ? 'Cargando avance…' : 'Abre la obra con conexión para ver su avance') : !hasBase ? 'Faltan cantidades y valores para medir el avance' : hasPlan ? `Plan ${Math.round(summary.planned)}% · ${gapLabel(summary.progress, summary.planned)}` : 'Avance acumulado · sin plan cargado'}</Text></View>
      </Pressable>
      {current && <View style={s.heroStats}>
        {access.avance && <View style={s.heroStat}><Text style={s.heroValue}>{summary.reports}</Text><Text style={s.heroCaption}>{summary.reports === 1 ? 'reporte hoy' : 'reportes hoy'}</Text></View>}
        {access.asistencia && <View style={s.heroStat}><Text style={s.heroValue}>{summary.present} / {summary.workers}</Text><Text style={s.heroCaption}>presentes hoy</Text></View>}
        {access.equipos && <View style={s.heroStat}><Text style={s.heroValue}>{summary.withoutReport}</Text><Text style={s.heroCaption}>{summary.withoutReport === 1 ? 'equipo sin reporte' : 'equipos sin reporte'}</Text></View>}
      </View>}
      {works.length > 1 && <Pressable accessibilityRole="button" accessibilityLabel="Cambiar de obra" onPress={() => setPicker(true)} style={s.heroSwitch}><Ionicons name="swap-horizontal" size={18} color="#FFFFFF"/><Text style={s.heroSwitchText}>Cambiar de obra ({works.length})</Text></Pressable>}
    </View> : <View style={s.company}><View style={s.companyIcon}><Ionicons name="business-outline" size={21} color={colors.blue}/></View><View style={s.flex}><Text style={s.companyName}>{profile?.empresa}</Text><Text style={s.companyRole}>{seesWorks ? 'Aún no tienes obras asignadas.' : 'Tu espacio de trabajo en terreno.'}</Text></View></View>}
    {current?.offline && <OfflineNote text={current.savedAt ? `Sin conexión. Datos de la obra guardados el ${savedAtLabel(current.savedAt)}.` : 'Sin conexión. Se muestra la última copia guardada.'}/>}
    {seesWorks && active && quick.length > 0 && <><Text accessibilityRole="header" style={s.sectionTitle}>Registrar ahora</Text><View style={s.quickRow}>{quick.map(item => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={`${item.label} en ${active.nombre}`} onPress={() => openWork(item.params)} style={({pressed})=>[s.quick,pressed&&{backgroundColor:colors.pressed}]}><View style={s.quickIcon}><Ionicons name={item.icon} size={24} color={colors.blue}/></View><Text style={s.quickLabel} numberOfLines={2}>{item.label}</Text></Pressable>)}</View></>}
    <TodayStatus/>
    <MyCompliance/>
    <UpdateRecommendation updates={updates}/>
    {attention.length > 0 && <><Text accessibilityRole="header" style={s.sectionTitle}>Requiere tu atención</Text><View style={s.list}>{attention.map((item, index) => <Pressable key={item.key} accessibilityRole="button" onPress={() => openWork({ seccion: item.section })} style={({pressed})=>[s.listRow,index>0&&s.listLine,pressed&&{opacity:.6}]}><View style={[s.listIcon,{backgroundColor:tones[item.tone][0]}]}><Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={20} color={tones[item.tone][1]}/></View><View style={s.flex}><Text style={s.moduleTitle}>{item.title}</Text><Text style={s.moduleText} numberOfLines={1}>{item.detail}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted}/></Pressable>)}</View></>}
    <Text accessibilityRole="header" style={s.sectionTitle}>Más accesos</Text>
    <View style={s.list}>{links.map((item, index) => <Pressable key={item.title} accessibilityRole="button" onPress={() => router.push(item.route as never)} style={({pressed})=>[s.listRow,index>0&&s.listLine,pressed&&{opacity:.6}]}><View style={[s.listIcon,{backgroundColor:colors.blueSoft}]}><Ionicons name={item.icon} size={20} color={colors.blue}/></View><View style={s.flex}><Text style={s.moduleTitle}>{item.title}</Text><Text style={s.moduleText} numberOfLines={1}>{item.text}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted}/></Pressable>)}</View>
    <Modal visible={picker} transparent animationType="slide" onRequestClose={() => setPicker(false)}><Pressable style={s.sheetOverlay} onPress={() => setPicker(false)}><Pressable style={[s.sheet, { paddingBottom: Math.max(20, insets.bottom + 8) }]} onPress={event => event.stopPropagation()}><View style={s.drawerTop}><View style={s.flex}><Text style={s.drawerTitle}>Elegir obra</Text><Text style={s.drawerMeta}>Inicio recordará la que elijas.</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar selección de obra" onPress={() => setPicker(false)} style={s.close}><Ionicons name="close" size={23} color={colors.ink}/></Pressable></View><ScrollView contentContainerStyle={{gap:8}}>{works.map(item => { const on = String(item.id) === activeId; return <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{selected:on}} onPress={() => choose(item)} style={[s.option,on&&s.optionOn]}><View style={s.flex}><Text style={s.moduleTitle}>{item.nombre}</Text>{item.cliente ? <Text style={s.moduleText} numberOfLines={1}>{item.cliente}</Text> : null}</View><Ionicons name={on?'radio-button-on':'radio-button-off'} size={22} color={on?colors.blue:colors.muted}/></Pressable>; })}</ScrollView></Pressable></Pressable></Modal>
    <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}><Pressable style={s.overlay} onPress={() => setMenu(false)}><Pressable style={[s.drawer, { paddingTop: Math.max(28, insets.top + 12) }]} onPress={event => event.stopPropagation()}><View style={s.drawerTop}><View><Text style={s.drawerTitle}>Mi cuenta</Text><Text style={s.drawerMeta}>{profile?.usuario} · {profile?.empresa}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar mi cuenta" onPress={() => setMenu(false)} style={s.close}><Ionicons name="close" size={23} color={colors.ink}/></Pressable></View><ScrollView style={{flex:1}} contentContainerStyle={{gap:20}}><AppearanceSettings/><Pressable style={s.setting} onPress={()=>{setMenu(false);router.push('/notificaciones')}}><View style={s.securityIcon}><Ionicons name="notifications-outline" size={22} color={colors.blue}/></View><View style={s.flex}><Text style={s.moduleTitle}>Centro de notificaciones</Text><Text style={s.moduleText}>{unread?`${unread} notificación${unread===1?'':'es'} sin leer.`:'No tienes avisos pendientes.'}</Text></View><Ionicons name="chevron-forward" size={19} color={colors.muted}/></Pressable><View style={s.setting}><View style={s.securityIcon}><Ionicons name="finger-print" size={23} color={colors.blue}/></View><View style={s.flex}><Text style={s.moduleTitle}>Acceso biométrico</Text><Text style={s.moduleText}>{biometricAvailable ? 'Protege el inicio de la sesión guardada.' : 'No disponible en este teléfono.'}</Text></View><Switch disabled={!biometricAvailable} value={biometricEnabled} onValueChange={toggle}/></View><UpdateSettings updates={updates}/></ScrollView><Pressable onPress={signOut} style={s.logout}><Ionicons name="log-out-outline" size={20} color={colors.red}/><Text style={s.logoutText}>Cerrar sesión</Text></Pressable></Pressable></Pressable></Modal>
    <BuildVersion />
  </Screen>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  brandRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},brand:{fontSize:13,fontWeight:'600',color:colors.muted},avatar:{width:44,height:44,borderRadius:22,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center'},avatarText:{fontSize:15,fontWeight:'700',color:colors.onPrimary},hero:{backgroundColor:colors.navy,borderRadius:22,padding:18,gap:16},heroTop:{flexDirection:'row',alignItems:'center',gap:16},heroPct:{fontSize:19,fontWeight:'700',color:'#FFFFFF'},heroLabel:{fontSize:12,fontWeight:'700',letterSpacing:1,color:'#B9C8EA'},heroName:{fontSize:20,lineHeight:26,fontWeight:'700',color:'#FFFFFF',marginTop:2},heroMeta:{fontSize:13,lineHeight:19,color:'#DBE4F5',marginTop:4},heroStats:{flexDirection:'row',gap:8},heroStat:{flex:1,minWidth:0,backgroundColor:'rgba(255,255,255,.1)',borderRadius:14,paddingVertical:10,paddingHorizontal:10},heroValue:{fontSize:19,fontWeight:'700',color:'#FFFFFF'},heroCaption:{fontSize:12,lineHeight:16,color:'#DBE4F5',marginTop:2},heroSwitch:{minHeight:44,borderRadius:13,borderWidth:1,borderColor:'rgba(255,255,255,.3)',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},heroSwitchText:{fontSize:13,fontWeight:'700',color:'#FFFFFF'},quickRow:{flexDirection:'row',gap:8},quick:{flex:1,minWidth:0,minHeight:92,borderRadius:16,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center',gap:8,paddingVertical:12,paddingHorizontal:4},quickIcon:{width:44,height:44,borderRadius:14,backgroundColor:colors.blueSoft,alignItems:'center',justifyContent:'center'},quickLabel:{fontSize:12,lineHeight:15,fontWeight:'600',color:colors.ink,textAlign:'center'},list:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.line,borderRadius:16,paddingHorizontal:14},listRow:{minHeight:64,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10},listLine:{borderTopWidth:1,borderTopColor:colors.line},listIcon:{width:40,height:40,borderRadius:12,alignItems:'center',justifyContent:'center'},sheetOverlay:{flex:1,backgroundColor:colors.overlay,justifyContent:'flex-end'},sheet:{maxHeight:'80%',backgroundColor:colors.surface,borderTopLeftRadius:24,borderTopRightRadius:24,padding:20,gap:14},option:{minHeight:60,flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:14,borderWidth:1,borderColor:colors.line},optionOn:{borderColor:colors.blue,backgroundColor:colors.selected},headerActions:{flexDirection:'row',gap:6,alignItems:'center',flexShrink:0},requestsButton:{height:44,width:112,paddingHorizontal:8,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},requestsLabel:{fontSize:13,fontWeight:'600',color:colors.blue},menuButton:{width:44,height:44,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},badge:{position:'absolute',right:-2,top:-3,minWidth:17,height:17,borderRadius:9,backgroundColor:colors.danger,alignItems:'center',justifyContent:'center',paddingHorizontal:3},badgeText:{fontSize:10,fontWeight:'600',color:colors.onPrimary},
  greeting:{fontSize:26,fontWeight:'700',letterSpacing:-0.6,color:colors.ink,marginTop:2},greetingText:{fontSize:14,lineHeight:21,color:colors.muted,marginTop:5},company:{flexDirection:'row',alignItems:'center',gap:12,padding:16,backgroundColor:colors.blueSoft,borderRadius:14,marginTop:4},companyIcon:{width:40,height:40,alignItems:'center',justifyContent:'center',backgroundColor:colors.surface,borderRadius:11},companyName:{fontSize:14,fontWeight:'600',color:colors.blue},companyRole:{fontSize:13,lineHeight:18,color:colors.muted,marginTop:2},sectionTitle:{fontSize:15,fontWeight:'700',color:colors.ink,marginTop:6,marginBottom:-6},moduleGrid:{flexDirection:'row',flexWrap:'wrap',gap:12},gridItem:{width:'47%',flexGrow:1},moduleTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},
  row:{flexDirection:'row',alignItems:'center',gap:13},flex:{flex:1,minWidth:0},moduleIcon:{width:40,height:40,borderRadius:11,backgroundColor:colors.blueSoft,alignItems:'center',justifyContent:'center'},securityIcon:{width:40,height:40,borderRadius:11,backgroundColor:colors.blueSoft,alignItems:'center',justifyContent:'center'},moduleTitle:{fontSize:15,fontWeight:'600',color:colors.ink},moduleText:{fontSize:13,color:colors.muted,lineHeight:18},overlay:{flex:1,backgroundColor:colors.overlay,alignItems:'flex-end'},drawer:{height:'100%',width:'88%',maxWidth:380,backgroundColor:colors.surface,padding:22,gap:20},drawerTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:18,borderBottomWidth:1,borderBottomColor:colors.line},drawerTitle:{fontSize:23,fontWeight:'600',color:colors.ink},drawerMeta:{fontSize:13,color:colors.muted,marginTop:4},close:{width:44,height:44,borderRadius:12,backgroundColor:colors.soft,alignItems:'center',justifyContent:'center'},setting:{padding:14,borderWidth:1,borderColor:colors.line,borderRadius:14,flexDirection:'row',alignItems:'center',gap:11},logout:{marginBottom:16,height:48,borderRadius:12,backgroundColor:colors.redSoft,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},logoutText:{fontSize:13,fontWeight:'600',color:colors.red}
});
