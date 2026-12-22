import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { COMPLIANCE_LABELS, assigneeWorks, compliancePeriodStart, complianceSummary, type ComplianceItem } from '@/lib/compliance.mjs';
import { supabase } from '@/lib/supabase';
import { cachedLoad } from '@/lib/workData';

type Row = Record<string, any>;
type Saved = { assignments: Row[]; logs: Row[]; forms: Row[]; responses: Row[]; works?: Row[] | null };

/**
 * Inicio: formularios preventivos asignados a la persona, con su estado del periodo.
 * Se muestra a todo usuario con asignaciones, tenga o no el módulo de Prevención.
 */
export function MyCompliance() {
  const { colors } = useTheme();
  const s = useThemedStyles(createStyles);
  const { profile } = useAuth();
  const [items, setItems] = useState<ComplianceItem[]>([]);
  const [todo, setTodo] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!profile) return;
    let live = true;
    void (async () => {
      try {
        const copy = await cachedLoad<Saved>(profile, 'mis-cumplimientos', async () => {
          const assigned = await supabase.from('prevencion_cumplimiento_asignaciones').select('*').eq('empresa', profile.empresa).eq('usuario_id', Number(profile.id)).eq('activo', true);
          if (assigned.error) throw assigned.error;
          const assignments: Row[] = assigned.data || [];
          if (!assignments.length) return { assignments, logs: [], forms: [], responses: [], works: null };
          const formIds = [...new Set(assignments.map(item => item.formulario_id).filter(id => id != null))];
          const weekStart = compliancePeriodStart('Semanal'), monthStart = compliancePeriodStart('Mensual');
          const earliest = weekStart < monthStart ? weekStart : monthStart;
          const [logs, forms, responses, person, workRows] = await Promise.all([
            supabase.from('prevencion_cumplimiento_registros').select('asignacion_id,fecha_cumplimiento,estado').in('asignacion_id', assignments.map(item => item.id)).gte('fecha_cumplimiento', earliest),
            supabase.from('prevencion_formularios').select('id,titulo,codigo,publico_token').eq('empresa', profile.empresa).in('id', formIds),
            supabase.from('prevencion_respuestas').select('formulario_id,inspector,created_at').in('formulario_id', formIds).gte('created_at', new Date(`${earliest}T00:00:00`).toISOString()),
            // Obras de la persona: sin una obra en ejecución no se exige el cumplimiento.
            supabase.from('usuarios').select('id,obras').eq('id', Number(profile.id)),
            supabase.from('obras').select('nombre,estado,fecha_inicio_real,fecha_termino_real').eq('empresa', profile.empresa),
          ]);
          const works = person.error || workRows.error ? null : assigneeWorks(person.data || [], workRows.data || []).get(Number(profile.id)) ?? null;
          if (logs.error) throw logs.error;
          // Sin el título o las respuestas la lista sigue siendo útil: no se bloquea por ellos.
          return { assignments, logs: logs.data || [], forms: forms.error ? [] : forms.data || [], responses: responses.error ? [] : responses.data || [], works };
        });
        if (!live) return;
        const summary = complianceSummary(copy.value.assignments, copy.value.logs, copy.value.responses, copy.value.forms, new Date(), copy.value.works ?? undefined);
        setItems(summary.items); setTodo(summary.todo);
      } catch { /* Sin conexión y sin copia guardada: Inicio sigue mostrando el resto. */ }
    })();
    return () => { live = false; };
  }, [profile]));

  if (!items.length) return null;
  const tones = { atrasado: [colors.redSoft, colors.red], pendiente: [colors.amberSoft, colors.amber], opcional: [colors.blueSoft, colors.blue], pausado: [colors.blueSoft, colors.muted], completado: [colors.greenSoft, colors.green] } as const;
  const icons = { atrasado: 'alert-circle-outline', pendiente: 'time-outline', opcional: 'ellipse-outline', pausado: 'pause-circle-outline', completado: 'checkmark-circle-outline' } as const;
  const open = (item: ComplianceItem) => router.push({ pathname: '/formulario/[id]', params: { id: String(item.formulario_id), asignacionId: String(item.id) } });
  return <>
    <View style={s.head}><Text accessibilityRole="header" style={s.title}>Mis cumplimientos de prevención</Text><Text style={s.count}>{todo ? `${todo} por hacer` : 'Al día'}</Text></View>
    <View style={s.list}>{items.map((item, index) => {
      const ready = Boolean(item.form?.publico_token);
      return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.title}. ${COMPLIANCE_LABELS[item.status]}. ${ready ? 'Abrir formulario' : 'Formulario no publicado'}`} disabled={!ready} onPress={() => open(item)} style={({ pressed }) => [s.row, index > 0 && s.line, pressed && { opacity: .6 }]}>
        <View style={[s.icon, { backgroundColor: tones[item.status][0] }]}><Ionicons name={icons[item.status]} size={20} color={tones[item.status][1]}/></View>
        <View style={s.flex}>
          <Text style={s.name} numberOfLines={2}>{item.title}</Text>
          <Text style={s.meta} numberOfLines={1}>{item.frecuencia} · {item.due}</Text>
          <Text style={[s.state, { color: ready ? tones[item.status][1] : colors.muted }]}>{ready ? COMPLIANCE_LABELS[item.status] : 'Formulario no publicado. Avisa a Prevención.'}</Text>
        </View>
        {ready && <Ionicons name="chevron-forward" size={18} color={colors.muted}/>}
      </Pressable>;
    })}</View>
  </>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6, marginBottom: -6 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.ink },
  count: { fontSize: 13, fontWeight: '700', color: colors.muted },
  list: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, paddingHorizontal: 14 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12 },
  line: { borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, lineHeight: 18 },
  state: { fontSize: 13, fontWeight: '700', marginTop: 2 },
});
