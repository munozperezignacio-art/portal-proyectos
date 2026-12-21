import { Ionicons } from '@expo/vector-icons';
import {ShareDailyProgress,productionDate} from './ShareDailyProgress';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionButton, Badge, Empty, Progress, Ring } from '@/components/ui';
import { partReportHistory } from '@/lib/workStatistics';
import type { ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';

type Row=Record<string,any>;
const reportDate=(r:Row)=>String(r.fecha||r.fecha_avance||r.created_at||'').slice(0,10);
const displayDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)?`${value.slice(8,10)}/${value.slice(5,7)}/${value.slice(0,4)}`:'Sin fecha informada';
const quantity=(value:unknown)=>Number.isFinite(Number(value))?Number(value).toLocaleString('es-CL',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';

export function WorkPartReports({parts,reports,cutoff,workId,workName,sender='',autoOpenDaily=false}:{parts:Row[];reports:Row[];cutoff:string;workId:number;workName:string;sender?:string;autoOpenDaily?:boolean}) {
  const {colors}=useTheme();const s=useThemedStyles(styles);const insets=useSafeAreaInsets();
  const [selected,setSelected]=useState<string|null>(null);
  const entries=useMemo(()=>parts.map((part,index)=>({key:String(part.id??index),part,history:partReportHistory(part,parts,reports)})),[parts,reports]);
  const current=entries.find(entry=>entry.key===selected);
  // Reporte del día: se abre directo desde la obra, con las últimas fechas que tienen reportes.
  const days=useMemo(()=>[...new Set(reports.map(productionDate).filter(Boolean))].sort().reverse().slice(0,7),[reports]);
  const [day,setDay]=useState<string|null>(()=>autoOpenDaily?days[0]||null:null);
  const [lateOnly,setLateOnly]=useState(false);
  const late=(part:Row)=>Number(part.planned)>Number(part.pct)+.1&&Number(part.pct)<100;
  const lateCount=entries.filter(entry=>late(entry.part)).length;
  const shown=lateOnly?entries.filter(entry=>late(entry.part)):entries;
  return <>
    {days.length>0&&<ActionButton tone="green" icon="logo-whatsapp" label="Reporte del día" detail="Actividades por hora y mensaje de WhatsApp" onPress={()=>setDay(days[0])}/>}
    <Modal visible={!!day} transparent animationType="slide" onRequestClose={()=>setDay(null)}>
      <View style={s.overlay}><View style={[s.sheet,{paddingBottom:Math.max(16,insets.bottom),marginTop:Math.max(20,insets.top)}]}>
        <View style={s.top}><View style={s.flex}><Text accessibilityRole="header" style={s.title}>Reporte del día</Text><Text style={s.name}>{workName}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar reporte del día" onPress={()=>setDay(null)} style={s.close}><Ionicons name="close" size={24} color={colors.ink}/></Pressable></View>
        {day&&<ScrollView contentContainerStyle={s.list} keyboardShouldPersistTaps="handled">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days}>{days.map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:value===day}} onPress={()=>setDay(value)} style={[s.day,value===day&&s.dayOn]}><Text style={[s.dayText,value===day&&s.dayTextOn]}>{displayDate(value)}</Text></Pressable>)}</ScrollView>
          <ShareDailyProgress key={day} initiallyOpen date={day} workId={workId} workName={workName} entries={entries} sender={sender}/>
        </ScrollView>}
      </View></View>
    </Modal>
    <View style={s.listHead}><Text accessibilityRole="header" style={s.listTitle}>Partidas ({entries.length})</Text>{lateCount>0&&<Pressable accessibilityRole="switch" accessibilityState={{checked:lateOnly}} onPress={()=>setLateOnly(value=>!value)} style={[s.filter,lateOnly&&s.filterOn]}><Text style={[s.filterText,lateOnly&&s.filterTextOn]}>Solo atrasadas ({lateCount})</Text></Pressable>}</View>
    <View style={s.partList}>{shown.map(({key,part,history},index)=>{const behind=late(part),pct=Math.max(0,Math.min(100,Number(part.pct)||0));return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${part.partida}. ${Math.round(pct)} por ciento. ${history.length} reportes`} onPress={()=>setSelected(key)} style={({pressed})=>[s.part,index>0&&s.partLine,pressed&&s.partPressed]}>
      <Ring value={pct} size={50} stroke={5} color={pct>=100?colors.green:behind?colors.amber:colors.blue}><Text style={s.ringText}>{Math.round(pct)}%</Text></Ring>
      <View style={s.flex}><Text style={s.name}>{part.partida}</Text><Text style={s.meta}>{quantity(part.done)} de {quantity(part.cantidad??part.cantidad_presupuestada)} {part.unidad} · {history.length?`${history.length} ${history.length===1?'reporte':'reportes'}`:'Sin reportes'}</Text>{behind&&<Text style={s.behind}>Bajo el plan ({Math.round(Number(part.planned))}%)</Text>}</View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted}/>
    </Pressable>;})}</View>
    <Modal visible={!!current} transparent animationType="slide" onRequestClose={()=>setSelected(null)}>
      <View style={s.overlay}><View style={[s.sheet,{paddingBottom:Math.max(16,insets.bottom),marginTop:Math.max(20,insets.top)}]}>
        <View style={s.top}><View style={s.flex}><Text accessibilityRole="header" style={s.title}>Reportes de avance</Text><Text style={s.name}>{current?.part.partida}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar reportes de avance" onPress={()=>setSelected(null)} style={s.close}><Ionicons name="close" size={24} color={colors.ink}/></Pressable></View>
        {current&&<><View style={s.summary}><Text style={s.name}>{quantity(current.part.done)} de {quantity(current.part.cantidad??current.part.cantidad_presupuestada)} {current.part.unidad}</Text><Progress value={current.part.pct}/><Text style={s.meta}>Acumulado al {displayDate(cutoff)} · {current.history.length} {current.history.length===1?'reporte':'reportes'}</Text></View>
          <FlatList data={current.history} keyExtractor={(item,index)=>String(item.id??index)} contentContainerStyle={s.list} initialNumToRender={10} ListEmptyComponent={<Empty text="Esta partida todavía no tiene reportes de avance."/>} renderItem={({item,index})=><View style={s.report}>
            <View style={s.between}><Text style={s.date}>{displayDate(reportDate(item))}</Text>{index===0&&<Badge>Más reciente</Badge>}</View>
            <Text style={s.amount}>{quantity(item.cantidad)} <Text style={s.unit}>{item.unidad||current.part.unidad}</Text></Text>
            <View style={s.row}><Ionicons name="person-outline" size={15} color={colors.muted}/><Text style={[s.meta,s.flex]}>{item.supervisor||item.responsable||'Sin responsable informado'}</Text></View>
            <Text style={s.note}>{String(item.observaciones||item.observacion||item.comentario||'Sin observaciones.').trim()||'Sin observaciones.'}</Text>
            {reportDate(item)>cutoff&&<Badge tone="amber">Fecha posterior al corte · no suma al avance</Badge>}
            <ShareDailyProgress reportId={Number(item.id)} date={productionDate(item)} workId={workId} workName={workName} entries={entries} sender={sender}/>
          </View>}/>
        </>}
      </View></View>
    </Modal>
  </>;
}
const styles=(c:ThemeColors)=>StyleSheet.create({listHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,marginTop:4},listTitle:{fontSize:15,fontWeight:'700',color:c.ink},filter:{minHeight:44,paddingHorizontal:14,borderRadius:22,borderWidth:1,borderColor:c.line,backgroundColor:c.surface,justifyContent:'center'},filterOn:{backgroundColor:c.amberSoft,borderColor:c.amber},filterText:{fontSize:13,fontWeight:'600',color:c.muted},filterTextOn:{color:c.amber},partList:{backgroundColor:c.surface,borderWidth:1,borderColor:c.line,borderRadius:16,paddingHorizontal:14},part:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14},partLine:{borderTopWidth:1,borderTopColor:c.line},partPressed:{opacity:.6},ringText:{fontSize:12,fontWeight:'700',color:c.ink},behind:{fontSize:12,fontWeight:'600',color:c.amber,marginTop:3},daily:{flexDirection:'row',alignItems:'center',gap:10,padding:14,borderRadius:14,backgroundColor:'#08704c'},dailyPressed:{backgroundColor:'#064e3b'},dailyTitle:{fontSize:15,fontWeight:'700',color:'white'},dailyMeta:{fontSize:13,color:'white'},days:{gap:8,paddingBottom:4},day:{paddingVertical:10,paddingHorizontal:14,borderRadius:999,borderWidth:1,borderColor:c.line,backgroundColor:c.soft},dayOn:{backgroundColor:c.primary,borderColor:c.primary},dayText:{color:c.ink,fontWeight:'600'},dayTextOn:{color:c.onPrimary},help:{fontSize:13,lineHeight:18,color:c.muted},row:{flexDirection:'row',alignItems:'center',gap:8},flex:{flex:1,minWidth:0},name:{fontSize:14,fontWeight:'600',lineHeight:21,color:c.ink},meta:{fontSize:13,lineHeight:18,color:c.muted},link:{fontSize:13,fontWeight:'600',color:c.blue},overlay:{flex:1,backgroundColor:c.overlay,justifyContent:'flex-end'},sheet:{maxHeight:'92%',backgroundColor:c.surface,borderTopLeftRadius:24,borderTopRightRadius:24,padding:20,gap:14,flexShrink:1},top:{flexDirection:'row',alignItems:'flex-start',gap:10},title:{fontSize:21,fontWeight:'700',color:c.ink,marginBottom:7},close:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:c.soft},summary:{backgroundColor:c.soft,borderRadius:13,padding:14,gap:9},list:{gap:12,paddingBottom:8},report:{padding:15,gap:10,borderWidth:1,borderColor:c.line,borderRadius:14},between:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8},date:{fontSize:13,fontWeight:'600',color:c.ink},amount:{fontSize:25,fontWeight:'700',color:c.blue},unit:{fontSize:14,fontWeight:'500',color:c.muted},note:{fontSize:13,lineHeight:20,color:c.ink}});
