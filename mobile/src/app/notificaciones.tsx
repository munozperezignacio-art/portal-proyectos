import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { groupNotifications } from '@/lib/homeSummary.mjs';
import { localToday } from '@/lib/statisticsDashboard';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Empty, ErrorBox, Header, Loading, Screen } from '@/components/ui';
import { fetchNotificationInbox, markNotificationRead, MobileNotification, openNotification } from '@/lib/notifications';


export default function NotificationsScreen(){
  const {colors}=useTheme();
  const s=useThemedStyles(createStyles);

  const { profile } = useAuth(); const [items,setItems]=useState<MobileNotification[]>([]); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  const load=useCallback(async()=>{if(!profile)return;setLoading(true);setError('');try{setItems(await fetchNotificationInbox(profile.id))}catch(e){setError(e instanceof Error?e.message:'No fue posible cargar las notificaciones.')}finally{setLoading(false)}},[profile]);
  useEffect(()=>{if(!profile)return;let active=true;fetchNotificationInbox(profile.id).then(rows=>{if(active)setItems(rows)}).catch(e=>{if(active)setError(e instanceof Error?e.message:'No fue posible cargar las notificaciones.')}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[profile]);
  const openItem=async(item:MobileNotification)=>{if(profile&&!item.leida_at){await markNotificationRead(profile.id,item.id).catch(()=>undefined);setItems(old=>old.map(row=>row.id===item.id?{...row,leida_at:new Date().toISOString()}:row))}openNotification({entregaId:item.id})};
  const sections=useMemo(()=>groupNotifications(items,localToday()),[items]);
  const unread=items.filter(item=>!item.leida_at);
  const [expanded,setExpanded]=useState<string|null>(null);
  const [marking,setMarking]=useState(false);
  const markAll=async()=>{if(!profile||marking||!unread.length)return;setMarking(true);const now=new Date().toISOString();const done=new Set<number>();
    // De a cinco, para no saturar la conexión del teléfono.
    for(let i=0;i<unread.length;i+=5)await Promise.all(unread.slice(i,i+5).map(item=>markNotificationRead(profile.id,item.id).then(()=>{done.add(item.id);}).catch(()=>undefined)));
    setItems(old=>old.map(row=>done.has(row.id)?{...row,leida_at:now}:row));setMarking(false);if(done.size<unread.length)setError('Algunos avisos no se pudieron marcar. Intenta de nuevo con conexión.');};
  const time=(value:string)=>new Date(value).toLocaleTimeString('es-CL',{hour:'2-digit',minute:'2-digit'});
  return <Screen refreshing={loading} onRefresh={load}><Pressable onPress={()=>router.back()} style={s.back}><Ionicons color={colors.ink} name="arrow-back" size={20}/><Text style={s.backText}>Volver</Text></Pressable><Header title="Notificaciones" subtitle={unread.length?`${unread.length} sin leer`:'Estás al día.'} icon="notifications-outline"/>{unread.length>0&&<Pressable accessibilityRole="button" disabled={marking} onPress={()=>void markAll()} style={[s.markAll,marking&&{opacity:.5}]}><Text style={s.markAllText}>{marking?'Marcando…':'Marcar todo leído'}</Text></Pressable>}<ErrorBox text={error}/>{loading&&!items.length?<Loading/>:items.length?sections.map(section=><View key={section.label} style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{section.label}</Text><View style={s.list}>{section.groups.map((group,index)=>{const single=group.items.length===1,open=expanded===group.key;return <View key={group.key} style={index>0&&s.line}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${group.title}. ${group.work}. ${single?'':`${group.items.length} avisos. `}${group.unread?`${group.unread} sin leer`:'leído'}`} onPress={()=>single?void openItem(group.items[0]):setExpanded(open?null:group.key)} style={({pressed})=>[s.row,pressed&&{opacity:.6}]}><View style={[s.icon,group.unread>0&&s.iconNew]}><Ionicons name={group.unread?'notifications':'notifications-outline'} size={20} color={group.unread?colors.orange:colors.muted}/></View><View style={s.flex}><Text style={[s.title,!group.unread&&s.titleRead]}>{group.title}</Text><Text style={s.meta}>{group.work} · {single?time(group.items[0].created_at):`${group.items.length} avisos`}</Text></View>{group.unread>0&&<Badge tone="amber">{group.unread>1?`${group.unread} nuevas`:'Nueva'}</Badge>}<Ionicons name={single?'chevron-forward':open?'chevron-up':'chevron-down'} size={19} color={colors.muted}/></Pressable>
    {!single&&open&&group.items.map(item=><Pressable key={item.id} accessibilityRole="button" onPress={()=>void openItem(item)} style={({pressed})=>[s.child,pressed&&{opacity:.6}]}><View style={[s.dot,{backgroundColor:item.leida_at?colors.track:colors.orange}]}/><Text style={s.childText}>{time(item.created_at)}</Text><Ionicons name="chevron-forward" size={17} color={colors.muted}/></Pressable>)}
  </View>;})}</View></View>):<Empty text="No tienes notificaciones asignadas."/>}</Screen>
}
const createStyles = (colors: ThemeColors) => StyleSheet.create({back:{flexDirection:'row',alignItems:'center',gap:7,minHeight:44},backText:{fontSize:13,fontWeight:'600',color:colors.ink},markAll:{alignSelf:'flex-start',minHeight:44,paddingHorizontal:14,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,justifyContent:'center'},markAllText:{fontSize:13,fontWeight:'600',color:colors.blue},section:{gap:8},sectionTitle:{fontSize:13,fontWeight:'700',color:colors.muted,textTransform:'uppercase',letterSpacing:.6},list:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.line,borderRadius:16,paddingHorizontal:14},line:{borderTopWidth:1,borderTopColor:colors.line},row:{minHeight:68,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12},icon:{width:42,height:42,borderRadius:13,backgroundColor:colors.pressed,alignItems:'center',justifyContent:'center'},iconNew:{backgroundColor:colors.amberSoft},flex:{flex:1,minWidth:0},title:{fontSize:14,lineHeight:20,fontWeight:'700',color:colors.ink},titleRead:{fontWeight:'500'},meta:{fontSize:12,color:colors.muted,marginTop:3},child:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10,paddingLeft:54},dot:{width:8,height:8,borderRadius:4},childText:{flex:1,fontSize:13,color:colors.ink}});
