import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { formsFor } from '@/lib/formService';
import { flushPendingWrites, pendingWriteCount } from '@/lib/offlineQueue';
import { summarizeToday } from '@/lib/todayStatus.mjs';

/** Franja de Inicio: conexión y registros guardados en el teléfono que faltan por enviar. */
export function TodayStatus() {
  const { colors } = useTheme();
  const s = useThemedStyles(createStyles);
  const { profile } = useAuth();
  const [online, setOnline] = useState(true);
  const [counts, setCounts] = useState({ pending: 0, drafts: 0 });
  const [sending, setSending] = useState(false);

  const refresh = useCallback(async () => {
    if (!profile) return;
    try {
      const [writes, forms] = await Promise.all([pendingWriteCount(), formsFor(profile).read()]);
      setCounts(summarizeToday(writes, forms?.records));
    } catch { /* El resumen es informativo: si falla la lectura local se mantiene el último valor. */ }
  }, [profile]);

  useEffect(() => NetInfo.addEventListener(state => {
    setOnline(Boolean(state.isConnected) && state.isInternetReachable !== false);
    void refresh();
  }), [refresh]);
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const send = async () => {
    if (!profile || sending || !online || !counts.pending) return;
    setSending(true);
    try { await Promise.allSettled([flushPendingWrites(), formsFor(profile).sync()]); }
    finally { await refresh(); setSending(false); }
  };

  const tone = !online ? colors.red : counts.pending ? colors.amber : colors.green;
  const pendingText = counts.pending === 1 ? '1 registro por enviar' : `${counts.pending} registros por enviar`;
  const title = online ? (counts.pending ? pendingText : 'En línea · todo enviado') : (counts.pending ? `Sin señal · ${pendingText}` : 'Sin señal');
  const detail = !online ? 'Lo que registres se guarda en el teléfono y se envía solo al volver la señal.' : counts.pending ? 'Toca para enviarlos ahora.' : counts.drafts ? `${counts.drafts} borrador${counts.drafts === 1 ? '' : 'es'} sin terminar en este teléfono.` : 'Nada pendiente en este teléfono.';
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} disabled={!counts.pending || !online || sending} onPress={send} style={({ pressed }) => [s.strip, pressed && s.pressed]}>
    <View style={[s.dot, { backgroundColor: tone }]}/>
    <View style={s.flex}><Text style={s.value}>{title}</Text><Text style={s.label}>{detail}</Text></View>
    {sending ? <ActivityIndicator color={colors.blue}/> : <Ionicons name={!online ? 'cloud-offline-outline' : counts.pending ? 'cloud-upload-outline' : 'cloud-done-outline'} size={22} color={tone}/>}
  </Pressable>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  strip: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  pressed: { backgroundColor: colors.pressed },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flex: { flex: 1, minWidth: 0 },
  value: { fontSize: 14, fontWeight: '700', color: colors.ink },
  label: { fontSize: 12, lineHeight: 16, color: colors.muted, marginTop: 2 },
});
