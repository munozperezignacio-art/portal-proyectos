import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DateField } from '@/components/DateField';
import { ActionButton } from '@/components/ui';
import { insertResilient } from '@/lib/offlineQueue';
import { localToday } from '@/lib/statisticsDashboard';
import type { ThemeColors } from '@/lib/theme';
import type { Profile } from '@/lib/types';
import { scheduleForDate } from '@/lib/weeklyWorkSchedule';
import { normalizeTime, STOPPAGE_REASONS, STOPPAGE_RESPONSIBLES, STOPPAGE_SCOPES, stoppageAmount, stoppageDaysText, stoppageDuration, stoppageDurationText, stoppageMoney, stoppagePayload, timeInput, workWindowBounds, workWindowFor, workWindowLabel } from '@/lib/workStoppage.mjs';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';

type Row = Record<string, any>;

/** Jornada de la obra por fecha: su horario semanal vigente o, si no tiene, la jornada ordinaria en días hábiles. */
const windowOf = (work: Row | null) => workWindowFor(date => scheduleForDate(work, date), undefined, Number(work?.jornada_ordinaria_horas) || 9);
const blank = (work: Row | null) => {
  const today = localToday(), bounds = workWindowBounds(windowOf(work)(today));
  return {
    fecha: today, fecha_hasta: today, hora_desde: bounds.start, hora_hasta: bounds.end, alcance: 'obra', partida_id: '', alcance_detalle: '',
    responsable: 'Mandante', motivo: STOPPAGE_REASONS[0], motivo_otro: '', detalle: '',
    se_cobra: Number(work?.tarifa_paralizacion_hora) > 0, monto_hora: work?.tarifa_paralizacion_hora ? String(work.tarifa_paralizacion_hora) : '', moneda: work?.tarifa_paralizacion_moneda || 'CLP', da_plazo: true,
  };
};

/**
 * Registro de una paralización desde terreno. Queda como "Registrada" en la Bitácora de Obra de la web, donde la
 * oficina la presenta y la aprueba; recién entonces suma plazo. Sin conexión se guarda en el teléfono y se envía sola.
 */
export function WorkStoppageEntry({ profile, workId, work, parts = [], equipment = [], onSaved }: { profile: Profile; workId: number; work: Row | null; parts?: Row[]; equipment?: Row[]; onSaved?: () => void }) {
  const { colors } = useTheme();
  const s = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false), [saving, setSaving] = useState(false), [form, setForm] = useState<Row>(() => blank(work));
  const windowFor = useMemo(() => windowOf(work), [work]);
  const dayWindow = windowFor(form.fecha) || windowFor(form.fecha_hasta);
  const set = (patch: Row) => setForm(current => ({ ...current, ...patch }));
  const duration = useMemo(() => { try { return { value: stoppageDuration(form, windowFor), error: '' }; } catch (x) { return { value: null, error: x instanceof Error ? x.message : 'Revisa las fechas y horas.' }; } }, [form, windowFor]);
  const executable = useMemo(() => parts.filter(part => !part.es_titulo && part.id != null), [parts]);
  const machines = useMemo(() => [...new Set(equipment.map(item => [item.tipo, item.patente].filter(Boolean).join(' · ')).filter(Boolean))], [equipment]);
  const charged = form.se_cobra && form.responsable === 'Mandante';
  const amount = duration.value && charged ? stoppageAmount(duration.value.horas, form.monto_hora) : 0;
  const start = () => { setForm(blank(work)); setOpen(true); };
  const save = async () => {
    if (!duration.value) return Alert.alert('Falta información', duration.error);
    let payload: Row;
    try { payload = stoppagePayload({ form, duration: duration.value, empresa: profile.empresa, workId, author: profile.nombre || profile.usuario, parts: executable }); }
    catch (x) { return Alert.alert('Falta información', x instanceof Error ? x.message : 'Revisa los datos.'); }
    setSaving(true);
    const result = await insertResilient('obra_paralizaciones', payload);
    setSaving(false);
    if (result.error) return Alert.alert('No fue posible guardar', result.error.message);
    setOpen(false); onSaved?.();
    Alert.alert(result.queued ? 'Guardada en el teléfono' : 'Paralización registrada', result.queued ? 'Se enviará automáticamente cuando vuelva la conexión.' : 'Quedó en la Bitácora de Obra. El plazo se suma cuando la oficina la apruebe.');
  };
  const time = (field: 'hora_desde' | 'hora_hasta', label: string) => <View style={s.time}><TextInput accessibilityLabel={`Hora ${label}`} value={form[field]} onChangeText={text => set({ [field]: timeInput(text) })} onBlur={() => set({ [field]: normalizeTime(form[field]) || form[field] })} keyboardType="number-pad" placeholder="08:00" placeholderTextColor={colors.muted} selectionColor={colors.blue} maxLength={5} style={s.input} /></View>;
  const pick = (value: string, options: [string, string][], onChange: (key: string) => void) => <View style={s.wrap}>{options.map(([key, label]) => <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: value === key }} onPress={() => onChange(key)} style={[s.pill, value === key && s.pillActive]}><Text style={[s.pillText, value === key && s.pillTextActive]}>{label}</Text></Pressable>)}</View>;

  return <>
    <ActionButton tone="plain" icon="pause-circle-outline" label="Registrar paralización" detail="Desde y hasta, con responsable y cobro" onPress={start} />
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}><View style={s.overlay}><View style={[s.sheet, { paddingBottom: Math.max(20, insets.bottom) }]}>
      <View style={s.top}><View style={s.flex}><Text style={s.title}>Registrar paralización</Text><Text style={s.hint}>{work?.nombre ? `${work.nombre} · ` : ''}queda en la Bitácora de Obra</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar registro" hitSlop={10} onPress={() => setOpen(false)}><Ionicons name="close" size={26} color={colors.ink} /></Pressable></View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <Text style={s.label}>Desde</Text>
        <View style={s.when}><View style={s.flex}><DateField label="Fecha de inicio" value={form.fecha} onChange={fecha => set({ fecha, ...(form.fecha_hasta === form.fecha || form.fecha_hasta < fecha ? { fecha_hasta: fecha } : {}) })} /></View>{time('hora_desde', 'de inicio')}</View>
        <Text style={s.label}>Hasta</Text>
        <View style={s.when}><View style={s.flex}><DateField label="Fecha de término" value={form.fecha_hasta} onChange={fecha_hasta => set({ fecha_hasta })} /></View>{time('hora_hasta', 'de término')}</View>
        <View accessibilityLiveRegion="polite" style={[s.note, duration.error ? s.noteWarn : null]}><Ionicons name={duration.error ? 'alert-circle-outline' : 'time-outline'} size={20} color={duration.error ? colors.orange : colors.blue} /><View style={s.flex}><Text style={s.noteText}>{duration.value ? `${stoppageDurationText(duration.value)}.` : duration.error}</Text><Text style={s.hint}>Se calculan solas con la jornada de la obra{dayWindow ? ` (${workWindowLabel(dayWindow)})` : ''}.</Text></View></View>

        <Text style={s.label}>Qué se paralizó</Text>
        {pick(form.alcance, STOPPAGE_SCOPES, alcance => set({ alcance, partida_id: '', alcance_detalle: '' }))}
        {form.alcance === 'partida' && (executable.length ? <ScrollView nestedScrollEnabled style={s.options}>{executable.map(part => <Pressable key={part.id} accessibilityRole="button" accessibilityState={{ selected: String(form.partida_id) === String(part.id) }} onPress={() => set({ partida_id: String(part.id) })} style={[s.option, String(form.partida_id) === String(part.id) && s.pillActive]}><Text style={[s.pillText, String(form.partida_id) === String(part.id) && s.pillTextActive]}>{part.partida}</Text></Pressable>)}</ScrollView> : <Text style={s.hint}>La obra no tiene partidas cargadas.</Text>)}
        {form.alcance === 'equipo' && machines.length > 0 && pick(form.alcance_detalle, machines.map(name => [name, name]), alcance_detalle => set({ alcance_detalle }))}
        {(form.alcance === 'cuadrilla' || (form.alcance === 'equipo' && !machines.length)) && <TextInput value={form.alcance_detalle} onChangeText={alcance_detalle => set({ alcance_detalle })} placeholder={form.alcance === 'equipo' ? 'Equipo paralizado' : 'Cuadrilla paralizada'} placeholderTextColor={colors.muted} selectionColor={colors.blue} maxLength={200} style={s.input} />}

        <Text style={s.label}>Responsable</Text>
        {pick(form.responsable, STOPPAGE_RESPONSIBLES.map(name => [name, name]), responsable => set({ responsable }))}
        <Text style={s.label}>Motivo</Text>
        {pick(form.motivo, STOPPAGE_REASONS.map(name => [name, name]), motivo => set({ motivo }))}
        {form.motivo === 'Otro' && <TextInput value={form.motivo_otro} onChangeText={motivo_otro => set({ motivo_otro })} placeholder="Describe el motivo" placeholderTextColor={colors.muted} selectionColor={colors.blue} maxLength={120} style={s.input} />}
        <Text style={s.label}>Detalle</Text>
        <TextInput value={form.detalle} onChangeText={detalle => set({ detalle })} placeholder="Qué pasó, quién dio la orden, qué quedó detenido" placeholderTextColor={colors.muted} selectionColor={colors.blue} multiline maxLength={1000} style={[s.input, s.area]} />

        {form.responsable === 'Mandante' ? <View style={s.box}>
          <View style={s.row}><View style={s.flex}><Text style={s.boxTitle}>Se cobra al mandante</Text><Text style={s.hint}>{charged && amount > 0 ? `${stoppageMoney(amount, form.moneda)} a cobrar` : 'Monto por cada hora detenida'}</Text></View><Switch accessibilityLabel="Se cobra al mandante" value={form.se_cobra} onValueChange={se_cobra => set({ se_cobra })} trackColor={{ true: colors.primary, false: colors.line }} /></View>
          {form.se_cobra && <View style={s.row}><TextInput accessibilityLabel="Monto por hora" value={String(form.monto_hora)} onChangeText={text => set({ monto_hora: text.replace(/[^\d.,]/g, '') })} keyboardType="decimal-pad" placeholder="Monto por hora" placeholderTextColor={colors.muted} selectionColor={colors.blue} style={[s.input, s.flex]} />{pick(form.moneda, [['CLP', '$'], ['UF', 'UF']], moneda => set({ moneda }))}</View>}
        </View> : <Text style={s.hint}>Solo se cobran las paralizaciones de responsabilidad del mandante.</Text>}
        <View style={s.box}><View style={s.row}><View style={s.flex}><Text style={s.boxTitle}>Da derecho a plazo</Text><Text style={s.hint}>{form.da_plazo && duration.value ? `Suma ${stoppageDaysText(duration.value)} cuando la oficina la apruebe` : 'El término de la obra no cambia'}</Text></View><Switch accessibilityLabel="Da derecho a plazo" value={form.da_plazo} onValueChange={da_plazo => set({ da_plazo })} trackColor={{ true: colors.primary, false: colors.line }} /></View></View>

        <Pressable accessibilityRole="button" disabled={saving} onPress={save} style={[s.save, saving && s.disabled]}><Text style={s.saveText}>{saving ? 'Guardando…' : 'Guardar paralización'}</Text></Pressable>
      </ScrollView>
    </View></View></Modal>
  </>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { maxHeight: '92%', backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, flex: { flex: 1, minWidth: 0 }, time: { width: 104 }, when: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 21, fontWeight: '700', color: colors.ink }, hint: { fontSize: 13, lineHeight: 18, color: colors.muted },
  body: { gap: 10, paddingBottom: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', color: colors.muted, marginTop: 5 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 13, padding: 13, fontSize: 15, color: colors.ink, minHeight: 48 }, area: { minHeight: 84, textAlignVertical: 'top' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderRadius: 13, backgroundColor: colors.blueSoft }, noteWarn: { backgroundColor: colors.amberSoft }, noteText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { minHeight: 44, justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 13, borderRadius: 12, backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.line },
  pillActive: { backgroundColor: colors.primary, borderColor: colors.primary }, pillText: { fontSize: 13, fontWeight: '600', color: colors.ink }, pillTextActive: { color: colors.onPrimary },
  options: { maxHeight: 200 }, option: { padding: 13, borderRadius: 12, backgroundColor: colors.soft, marginBottom: 7 },
  box: { gap: 10, padding: 13, borderRadius: 14, borderWidth: 1, borderColor: colors.line }, boxTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  save: { height: 52, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 4 }, saveText: { color: colors.onPrimary, fontWeight: '700' }, disabled: { opacity: .6 },
});
