import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { colors, radius } from '@/theme';

/**
 * Animasi "+N POIN!" — HANYA tampilan. Dipicu oleh data yang sudah dikonfirmasi server
 * (atau oleh Mode Demo). Tidak menulis apa pun, jadi tidak mungkin menggandakan poin.
 */
export function PointsToast({ event, demo }: { event: { key: string; points: number; accepted: boolean; reason?: string | null } | null; demo?: boolean }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!event) return;
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 6 }),
      Animated.delay(1800),
      Animated.timing(anim, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [event?.key]);
  if (!event) return null;
  const ok = event.accepted;
  return (
    <Animated.View
      pointerEvents="none"
      style={[st.wrap, { opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }, { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }]}
    >
      <View style={[st.box, { borderColor: ok ? colors.primary : colors.danger }]}>
        <Ionicons name={ok ? 'checkmark-circle' : 'close-circle'} size={44} color={ok ? colors.primary : colors.danger} />
        {ok ? (
          <>
            <Text style={[st.big, { color: colors.gold }]}>+{event.points} Poin</Text>
            <Text style={st.small}>Botol berhasil diterima</Text>
            <Text style={st.tiny}>{demo ? 'Saldo DEMO diperbarui (bukan saldo asli)' : 'Saldo poin berhasil diperbarui'}</Text>
          </>
        ) : (
          <>
            <Text style={[st.big, { color: colors.danger }]}>Botol ditolak</Text>
            <Text style={st.small}>{event.reason ?? 'Tidak memenuhi kriteria'}</Text>
            <Text style={st.tiny}>Ambil kembali botolmu · 0 poin</Text>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, top: '30%', alignItems: 'center', zIndex: 50 },
  box: { borderRadius: radius.xl, paddingVertical: 22, paddingHorizontal: 32, alignItems: 'center', minWidth: 250, elevation: 8, backgroundColor: colors.card, borderWidth: 2 },
  big: { color: colors.white, fontSize: 30, fontWeight: '800', marginTop: 6 },
  small: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  tiny: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
});
