import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/lib/theme';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { formsFor } from '@/lib/formService';
import { flushPendingWrites, pendingWriteCount } from '@/lib/offlineQueue';
import { summarizeToday } from '@/lib/todayStatus.mjs';

/** Resumen de Inicio: conexión, registros guardados en el teléfono y avisos sin leer. */
export function TodayStatus({ unread }: { unread: number }) {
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

  const pendingTone = counts.pending ? colors.amber : colors.green;
  return <View style={s.row}>
    <View accessible accessibilityLabel={online ? 'Con conexión' : 'Sin conexión'} style={s.tile}>
      <Ionicons name={online ? 'cloud-done-outline' : 'cloud-offline-outline'} size={22} color={online ? colors.green : colors.red}/>
      <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{online ? 'En línea' : 'Sin señal'}</Text>
      <Text style={s.label} numberOfLines={2}>{online ? 'Conexión activa' : 'Se guarda en el teléfono'}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={counts.pending ? `${counts.pending} registros por enviar. Enviar ahora` : 'Sin registros por enviar'} disabled={!counts.pending || !online || sending} onPress={send} style={({ pressed }) => [s.tile, pressed && s.pressed]}>
      {sending ? <ActivityIndicator color={colors.blue}/> : <Ionicons name={counts.pending ? 'cloud-upload-outline' : 'checkmark-circle-outline'} size={22} color={pendingTone}/>}
      <Text style={s.value} numberOfLines={1}>{counts.pending}</Text>
      <Text style={s.label} numberOfLines={2}>{counts.pending ? (online ? 'Por enviar · tocar' : 'Por enviar') : counts.drafts ? `Todo enviado · ${counts.drafts} borrador${counts.drafts === 1 ? '' : 'es'}` : 'Todo enviado'}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={`${unread} avisos sin leer`} onPress={() => router.push('/notificaciones')} style={({ pressed }) => [s.tile, pressed && s.pressed]}>
      <Ionicons name={unread ? 'notifications' : 'notifications-outline'} size={22} color={unread ? colors.blue : colors.muted}/>
      <Text style={s.value} numberOfLines={1}>{unread > 99 ? '99+' : unread}</Text>
      <Text style={s.label} numberOfLines={2}>{unread === 1 ? 'Aviso sin leer' : 'Avisos sin leer'}</Text>
    </Pressable>
  </View>;
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minWidth: 0, minHeight: 104, padding: 12, gap: 4, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  pressed: { backgroundColor: colors.pressed },
  value: { fontSize: 20, fontWeight: '700', color: colors.ink, marginTop: 2 },
  label: { fontSize: 12, lineHeight: 16, color: colors.muted },
});
