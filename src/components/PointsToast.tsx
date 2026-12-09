import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Bottle } from '@/components/Brand';
import { Confetti, CountUp, GlowPulse } from '@/components/Celebrate';
import { colors, radius } from '@/theme';

type Ev = { key: string; points: number; accepted: boolean; reason?: string | null };

/**
 * Pop-up "Botol Diterima!" per botol — HANYA tampilan. Dipicu oleh setoran yang SUDAH tercatat di server
 * (atau oleh Mode Demo), jadi ketiga langkahnya memang sudah selesai saat dicentang. Tidak menulis data apa pun.
 */
export function PointsToast({ event, demo }: { event: Ev | null; demo?: boolean }) {
  const anim = useRef(new Animated.Value(0)).current;
  const steps = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (!event) return;
    Haptics.notificationAsync(event.accepted ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    anim.setValue(0); steps.forEach((s) => s.setValue(0));
    Animated.parallel([
      Animated.sequence([
        Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 6 }),
        Animated.delay(2600),
        Animated.timing(anim, { toValue: 0, duration: 300, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.stagger(260, steps.map((s) => Animated.spring(s, { toValue: 1, friction: 5, useNativeDriver: true }))),
    ]).start();
  }, [event?.key]);
  if (!event) return null;
  const ok = event.accepted;
  const LABELS = ['Memeriksa botol', 'Menghitung poin', 'Memperbarui saldo'];
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st.wrap, { opacity: anim }]} accessibilityLiveRegion="assertive">
      {ok ? <Confetti key={event.key} count={28} bursts={1} /> : null}
      <Animated.View style={[st.box, { borderColor: ok ? colors.primary : colors.danger }, {
        transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }, { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
      }]}>
        <View style={{ width: 110, height: 110, alignItems: 'center', justifyContent: 'center' }}>
          <GlowPulse size={100} color={ok ? colors.primary : colors.danger} />
          <Bottle height={84} />
          <View style={[st.badge, { backgroundColor: ok ? colors.primary : colors.danger }]}>
            <Ionicons name={ok ? 'checkmark' : 'close'} size={20} color={colors.white} />
          </View>
        </View>
        {ok ? (
          <>
            <Text style={st.big}>Botol Diterima!</Text>
            <CountUp key={event.key} to={event.points} prefix="+" suffix=" Poin" duration={800} delay={500} style={st.points} />
            <View style={{ alignSelf: 'stretch', marginTop: 12, gap: 8 }}>
              {LABELS.map((l, i) => (
                <Animated.View key={l} style={{ flexDirection: 'row', alignItems: 'center', opacity: steps[i], transform: [{ translateX: steps[i].interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }}>
                  <View style={st.tick}><Ionicons name="checkmark" size={13} color={colors.white} /></View>
                  <Text style={{ color: colors.text, fontSize: 14, marginLeft: 10 }}>{l}</Text>
                </Animated.View>
              ))}
            </View>
            <Text style={st.tiny}>{demo ? 'Saldo DEMO diperbarui (bukan saldo asli)' : 'Sudah dikonfirmasi server WasteUp'}</Text>
          </>
        ) : (
          <>
            <Text style={[st.big, { color: colors.danger }]}>Botol Ditolak</Text>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 4, textAlign: 'center' }}>{event.reason ?? 'Tidak memenuhi kriteria'}</Text>
            <Text style={st.tiny}>Ambil kembali botolmu · 0 poin</Text>
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(2,10,6,0.55)', zIndex: 50 },
  box: { borderRadius: radius.xl, paddingVertical: 24, paddingHorizontal: 28, alignItems: 'center', width: 280, elevation: 8, backgroundColor: colors.card, borderWidth: 2 },
  badge: { position: 'absolute', right: 14, bottom: 8, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.card },
  tick: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  big: { color: colors.text, fontSize: 24, fontWeight: '800', marginTop: 8 },
  points: { color: colors.gold, fontSize: 32, fontWeight: '800', marginTop: 2 },
  tiny: { color: colors.textMuted, fontSize: 12, marginTop: 12, textAlign: 'center' },
});
