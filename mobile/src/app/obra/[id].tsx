import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import {SpecialtyAdvanceNavigator as SpecialtyJournal} from '@/components/SpecialtyAdvanceNavigator';
import {WorkPrevention} from '@/components/WorkPrevention';
import {OfflineWorkForms} from '@/components/OfflineWorkForms';
import {canReadForms} from '@/lib/formService';
import type { ThemeColors } from '@/lib/theme';
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { WorkPartReports } from '@/components/WorkPartReports';
import { WorkStatistics } from '@/components/WorkStatistics';
import { Badge, Card, Chips, Empty, ErrorBox, Loading, OfflineNote, Ring, Screen } from '@/components/ui';
import { emptyWorkData, loadWorkData, rememberActiveWork, savedAtLabel, upcomingMaintenance } from '@/lib/workData';
import { gapLabel } from '@/lib/homeSummary.mjs';
import { ManualAttendance } from '@/components/ManualAttendance';
import { WorkEntryActions } from '@/components/WorkEntryActions';
import { WorkStoppageEntry } from '@/components/WorkStoppageEntry';

import { can, canAccessWork } from '@/lib/types';

import { localToday } from '@/lib/statisticsDashboard';
import { lastClosedBusinessDay, productionMetrics } from '@/lib/workStatistics';

type Row = Record<string, any>;
const tabs = [
  { key: 'avance', label: 'Avance' }, { key: 'equipos', label: 'Maquinaria' },
  { key: 'asistencia', label: 'Asistencia' }, { key: 'subcontratos', label: 'Subcontratos' },
  { key: 'prevencion', label: 'Prevención' },{key:'operacionales',label:'Registros operacionales'},{ key: 'estadisticas', label: 'Estadísticas' },
];
const day = (value: any) => String(value || '').slice(0, 10);
const today = localToday;


export default function WorkDetail() {
  const {colors}=useTheme();
  const s=useThemedStyles(createStyles);

  const { id, nombre, especialidad, seccion, accion } = useLocalSearchParams<{ id: string; nombre: string; especialidad?:string;seccion?:string;accion?:string }>();
  const { profile } = useAuth();
  useEffect(()=>{
    const permissions:Record<string,string>={avance:'obras.avances.ver',equipos:'obras.maquinaria.ver',asistencia:'obras.personal.ver',subcontratos:'obras.subcontratos.ver',prevencion:'obras.prevencion.ver',estadisticas:'obras.gestion.ver'};
    if(seccion&&permissions[seccion]&&can(profile,permissions[seccion]))setTab(seccion);
  },[seccion,profile]);
  const authorized = canAccessWork(profile, nombre);
  // Mismos permisos que exige la base de datos para registrar una paralización.
  const canStop = ['obras.avances.crear','obras.avances.editar','obras.ficha.crear','obras.ficha.editar','obras.gestion.crear','obras.gestion.editar'].some(key => can(profile, key));
  const [tab, setTab] = useState(() => (can(profile,'obras.avances.ver')||can(profile,'obras.topografia.editar')) ? 'avance' : can(profile,'obras.maquinaria.ver') ? 'equipos' : can(profile,'obras.personal.ver') ? 'asistencia' : can(profile,'obras.subcontratos.ver') ? 'subcontratos' : can(profile,'obras.prevencion.ver') ? 'prevencion' : 'estadisticas'); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [specialtyOpen,setSpecialtyOpen]=useState(especialidad==='1');
  const [expandedAttendance, setExpandedAttendance] = useState<string | null>(null);
  const [data, setData] = useState<Row>(emptyWorkData);
  const [offline, setOffline] = useState('');
  const load = async () => {
    setLoading(true); setError(''); setOffline('');
    if (!authorized || !profile) { setError('No tienes acceso asignado a esta obra.'); setLoading(false); return; }
    try {
      const result = await loadWorkData(profile, id);
      setData(result.data);
      if (result.offline) setOffline(result.savedAt ? `Sin conexión. Ves la obra como quedó guardada el ${savedAtLabel(result.savedAt)}.` : 'Sin conexión. Solo están guardadas las partidas; abre la obra con conexión para guardar el resto.');
      void rememberActiveWork(profile, id);
    } catch (x) { setError(x instanceof Error ? x.message : 'No fue posible cargar la obra.'); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [id, profile, nombre, authorized]);

  const metrics = useMemo(() => {
    const cutoff = today();
    const { detail, progress, planned } = productionMetrics(data.parts, data.adv, cutoff, lastClosedBusinessDay(cutoff));
    const latest = data.attendance.map((item: Row) => day(item.fecha_marcacion || item.created_at)).filter(Boolean).sort().at(-1);
    const present = new Set(data.attendance.filter((item: Row) => day(item.fecha_marcacion || item.created_at) === latest && String(item.asistencia).toLowerCase().includes('pres')).map((item: Row) => item.rut || item.trabajador));
    return { detail, progress, planned, present: present.size, total: data.workers.length, latest };
  }, [data]);
  const upcoming = useMemo(() => upcomingMaintenance(data.equip), [data.equip]);
  const hasBase = metrics.detail.some((part: Row) => part.budget > 0);
  const hasPlan = hasBase && metrics.detail.some((part: Row) => part.fecha_inicio);
  const attendanceDays = useMemo(() => (Object.values(data.attendance.reduce((groups: Record<string, Row>, item: Row) => { const date = day(item.fecha_marcacion || item.created_at) || 'Sin fecha'; if (!groups[date]) groups[date] = { date, rows: [] }; groups[date].rows.push(item); return groups; }, {})) as Row[]).map((group: Row) => { const unique = new Map(group.rows.map((item: Row) => [String(item.rut || item.trabajador || item.id), item])); const rows = [...unique.values()] as Row[]; return { ...group, rows, present: rows.filter(item => String(item.asistencia || item.estado || '').toLowerCase().includes('pres')).length, absent: rows.filter(item => !String(item.asistencia || item.estado || '').toLowerCase().includes('pres')).length }; }).sort((a: Row, b: Row) => String(b.date).localeCompare(String(a.date))), [data.attendance]);


  return <Screen refreshing={loading} onRefresh={load}>
    <Pressable onPress={() => router.back()} style={s.back}><Ionicons color={colors.ink} name="arrow-back" size={20} /><Text style={s.backText}>Volver</Text></Pressable>
    <View style={s.hero}>
      <Ring value={metrics.progress} size={76} stroke={8} color={colors.orange} track="rgba(255,255,255,.22)"><Text style={s.heroPct}>{hasBase ? `${Math.round(metrics.progress)}%` : '—'}</Text></Ring>
      <View style={s.flex}><Text accessibilityRole="header" style={s.heroName}>{data.work?.nombre || nombre || 'Obra'}</Text><Text style={s.heroMeta}>{!hasBase ? (loading ? 'Cargando avance…' : 'Faltan cantidades y valores para medir el avance') : hasPlan ? `Plan ${Math.round(metrics.planned)}% · ${gapLabel(metrics.progress, metrics.planned)}` : 'Avance acumulado · sin plan cargado'}</Text></View>
    </View>
    <OfflineNote text={offline} />
    <Chips value={tab} options={tabs.filter(item => item.key==='operacionales'?canReadForms(profile):item.key === 'avance' ? can(profile,'obras.avances.ver')||can(profile,'obras.topografia.editar') : item.key === 'equipos' ? can(profile,'obras.maquinaria.ver') : item.key === 'asistencia' ? can(profile,'obras.personal.ver') : item.key === 'subcontratos' ? can(profile,'obras.subcontratos.ver') : item.key==='prevencion'?can(profile,'obras.prevencion.ver'):can(profile,'obras.gestion.ver'))} onChange={setTab} />
    {tab==='operacionales'&&authorized&&profile&&<OfflineWorkForms profile={profile} workId={Number(id)} workName={data.work?.nombre||nombre||''}/>}
    {tab==='prevencion'&&authorized&&profile&&data.work&&<WorkPrevention profile={profile} workName={data.work.nombre}/>}
    {tab === 'avance' && authorized && profile && <SpecialtyJournal key={id} onOpenChange={setSpecialtyOpen} initialOpen={especialidad==='1'} profile={profile} workId={Number(id)} parts={data.parts||[]} onSaved={load} renderQuantityAction={({pileParts,closedDays,openPile})=>can(profile,'obras.avances.crear')?<WorkEntryActions mode="progress" autoOpen={accion==='registrar'} profile={profile} workId={Number(id)} workName={data.work?.nombre || nombre || ''} parts={data.parts} onSaved={load} pileParts={pileParts} closedDays={closedDays} onPile={openPile}/>:null}/>}
    {tab === 'avance' && !specialtyOpen && authorized && profile && data.work && canStop && <WorkStoppageEntry profile={profile} workId={Number(id)} work={data.work} parts={data.parts} equipment={data.equip} />}
    {tab === 'asistencia' && data.work && can(profile,'obras.personal.crear') && <ManualAttendance profile={profile!} workId={Number(id)} workName={data.work?.nombre || nombre || ''} work={data.work} onSaved={load} />}
    <ErrorBox text={error} />
    {loading && !data.parts.length ? <Loading /> : <>
      {tab === 'avance' && !specialtyOpen && authorized && can(profile,'obras.avances.ver') && (metrics.detail.length ? <WorkPartReports autoOpenDaily={accion==='reporte'} sender={profile?.nombre||profile?.usuario||''} workId={Number(id)} workName={data.work?.nombre||nombre||''} key={id} parts={metrics.detail} reports={data.adv} cutoff={today()}/> : <Empty text="La obra aún no tiene partidas cargadas." />)}
      {tab === 'equipos' && <><Text style={s.help}>Selecciona un equipo para ver su historial y las acciones que tu rol puede realizar en esta obra.</Text>{data.equip.length ? data.equip.map((item: Row) => <Card key={item.id} onPress={() => router.push({ pathname: '/equipo/[id]', params: { id: String(item.id), obra: nombre || '' } })}><View style={s.row}><View style={s.flex}><Text style={s.name}>{item.tipo} · {item.patente || 'S/P'}</Text><Text style={s.meta}>{item.marca || 'Sin marca'} · Lectura {Number(item.horometro_inicial || 0).toLocaleString('es-CL')}</Text></View><Ionicons name="chevron-forward" size={18} color={colors.muted} /></View></Card>) : <Empty text="No hay equipos asignados a esta obra." />}<Text style={s.section}>Próximas mantenciones</Text>{upcoming.length ? upcoming.slice(0, 8).map((entry: Row, index: number) => <Card key={`${entry.item.id}-${index}`}><Badge tone={entry.remaining <= 0 ? 'red' : entry.remaining <= 10 ? 'amber' : 'green'}>{entry.remaining <= 0 ? 'Vencida' : 'Próxima'}</Badge><Text style={s.name}>{entry.item.tipo} · {entry.item.patente}</Text><Text style={s.meta}>{entry.plan.nombre || 'Mantención'} · {Math.max(0, entry.remaining)} {entry.plan.unidad || 'horas'} restantes</Text></Card>) : <Empty text="No hay planes de mantención configurados." />}</>}
      {tab === 'asistencia' && <><Card><Text style={s.metric}>{metrics.present} de {metrics.total}</Text><Text style={s.meta}>presentes en la última jornada registrada {metrics.latest || ''}</Text></Card><Text style={s.section}>Historial de asistencia</Text>{attendanceDays.length ? attendanceDays.map((group: Row) => <Card key={group.date} onPress={() => setExpandedAttendance(value => value === group.date ? null : group.date)}><View style={s.row}><View style={s.flex}><Text style={s.name}>{group.date}</Text><Text style={s.meta}>{group.present} presentes · {group.absent} ausentes · {group.rows.length} registros</Text></View><Ionicons name={expandedAttendance === group.date ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted}/></View>{expandedAttendance === group.date && <View style={s.attendanceList}>{group.rows.map((item: Row) => { const present = String(item.asistencia || item.estado || '').toLowerCase().includes('pres'); return <View key={item.id || `${item.rut}-${item.trabajador}`} style={s.attendanceRow}><Ionicons name={present ? 'checkmark-circle' : 'close-circle'} size={18} color={present ? colors.green : colors.red}/><View style={s.flex}><Text style={s.attendanceName}>{item.trabajador || item.nombre || item.rut || 'Trabajador'}</Text><Text style={s.meta}>{item.cargo || item.rut || ''}</Text><Text style={s.meta}>Otras horas: {Number(item.otras_horas||0).toLocaleString('es-CL')} h</Text></View><Badge tone={present ? 'green' : 'red'}>{present ? 'Presente' : (item.asistencia || item.estado || 'Ausente')}</Badge></View>})}</View>}</Card>) : <Empty text="Todavía no hay jornadas de asistencia registradas."/>}</>}
      {tab === 'subcontratos' && <>{data.sub.length ? data.sub.map((item: Row) => <Card key={item.id} onPress={() => router.push({ pathname: '/subcontrato/[id]', params: { id: String(item.id), obra: nombre || '', nombre: item.empresa_nombre || 'Subcontrato' } })}><View style={s.row}><View style={s.flex}><Text style={s.name}>{item.empresa_nombre || 'Subcontrato'}</Text><Text style={s.meta}>{item.rut_empresa || ''} · {item.estado_cumplimiento || item.estado || 'Activo'}</Text></View><Ionicons name="chevron-forward" size={20} color={colors.muted} /></View></Card>) : <Empty text="No hay subcontratos registrados." />}<View style={s.stats}><Metric value={data.subAdv.length} label="Avances enviados" /><Metric value={data.subAttendance.length} label="Asistencias" /><Metric value={data.subPayments.length} label="Estados de pago" /></View></>}
      {tab === 'estadisticas' && authorized && <WorkStatistics data={data} upcoming={upcoming} onNavigate={setTab} access={{avance:can(profile,'obras.avances.ver'),equipos:can(profile,'obras.maquinaria.ver'),asistencia:can(profile,'obras.personal.ver')}}/>}
    </>}
  </Screen>;
}

function Metric({ value, label }: { value: number; label: string }) {
  const s=useThemedStyles(createStyles);
 return <Card><Text style={s.metricSmall}>{value}</Text><Text style={s.meta}>{label}</Text></Card>; }
const createStyles = (colors: ThemeColors) => StyleSheet.create({ hero: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, borderRadius: 20, backgroundColor: colors.navy }, heroPct: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' }, heroName: { fontSize: 19, lineHeight: 25, fontWeight: '700', color: '#FFFFFF' }, heroMeta: { fontSize: 13, lineHeight: 19, color: '#DBE4F5', marginTop: 4 }, back: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, marginBottom: -8 }, backText: { fontSize: 13, fontWeight:'600', color: colors.ink }, actions: { flexDirection: 'row', gap: 8 }, help:{fontSize:13,color:colors.muted,lineHeight:18,paddingHorizontal:2}, section: { fontSize: 13, fontWeight:'700', textTransform: 'uppercase', color: colors.ink }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, flex: { flex: 1 }, name: { fontSize: 14, fontWeight:'700', color: colors.ink }, meta: { fontSize:13, color: colors.muted }, metric: { fontSize: 28, fontWeight:'700', color: colors.green }, warning: { color: colors.orange }, metricSmall: { fontSize: 24, fontWeight:'700', color: colors.blue }, label: { fontSize:13, fontWeight:'600', textTransform: 'uppercase', color: colors.muted }, stats: { flexDirection: 'row', gap: 10 },attendanceList:{marginTop:10,borderTopWidth:1,borderTopColor:colors.line},attendanceRow:{minHeight:50,flexDirection:'row',alignItems:'center',gap:9,borderBottomWidth:1,borderBottomColor:colors.line},attendanceName:{fontSize:13,fontWeight:'600',color:colors.ink} });
