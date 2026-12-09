import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { PillButton } from '@/components/Brand';
import { CheckBadge, Confetti, CountUp, Floating, GiftBox, GlowPulse, PopIn, Rays, Sparkles } from '@/components/Celebrate';
import { colors, radius, space } from '@/theme';

/**
 * Layar hasil berhasil yang meriah (konfeti, kado, sinar, angka menghitung naik).
 * Dipakai HANYA setelah server mengonfirmasi: ringkasan sesi selesai, hasil klaim, penukaran diajukan.
 */
export function SuccessHero({ title, lead, points, pointsPrefix = '+', rows, detailTitle = 'Detail Transaksi', primary, onPrimary, onHome, note, visual = 'gift', status, children }: {
  title: string; lead?: string; points: number | null; pointsPrefix?: string;
  rows: [string, string][]; detailTitle?: string; status?: { label: string; tone: 'green' | 'gold' };
  primary: string; onPrimary: () => void; onHome: () => void; note?: string; visual?: 'gift' | 'check'; children?: React.ReactNode;
}) {
  useEffect(() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, []);
  return (
    <View style={{ alignItems: 'center' }}>
      <Confetti count={46} bursts={2} />
      <View style={{ width: '100%', height: 230, alignItems: 'center', justifyContent: 'center' }}>
        <Rays size={300} />
        <GlowPulse size={visual === 'gift' ? 170 : 130} color={visual === 'gift' ? colors.gold : colors.primary} />
        <Sparkles size={230} />
        <PopIn>
          {visual === 'gift' ? <Floating><GiftBox size={170} /></Floating> : <CheckBadge size={110} />}
        </PopIn>
      </View>
      <PopIn delay={150}>
        <Text style={{ color: colors.text, fontSize: 27, fontWeight: '800', textAlign: 'center' }} accessibilityRole="header">{title}</Text>
      </PopIn>
      {lead ? <Text style={{ color: colors.textMuted, fontSize: 15, marginTop: 6 }}>{lead}</Text> : null}
      {points != null ? (
        <CountUp to={points} prefix={pointsPrefix} suffix=" Poin" style={{ color: colors.gold, fontSize: 42, fontWeight: '800', marginTop: 2 }} />
      ) : null}

      <View style={{ alignSelf: 'stretch', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg, marginTop: space.xl }}>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: space.sm }}>{detailTitle}</Text>
        {rows.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', paddingVertical: 6, gap: space.md }}>
            <Text style={{ color: colors.textMuted, fontSize: 14, width: 110 }}>{k}</Text>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{v}</Text>
          </View>
        ))}
        {status ? (
          <View style={{ flexDirection: 'row', paddingVertical: 6, gap: space.md, alignItems: 'center' }}>
            <Text style={{ color: colors.textMuted, fontSize: 14, width: 110 }}>Status</Text>
            <Ionicons name={status.tone === 'green' ? 'checkmark-circle' : 'time'} size={18} color={status.tone === 'green' ? colors.primary : colors.gold} />
            <Text style={{ color: status.tone === 'green' ? colors.secondary : colors.goldLight, fontSize: 14, fontWeight: '700', marginLeft: -6 }}>{status.label}</Text>
          </View>
        ) : null}
      </View>
      {children}
      {note ? <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: space.md }}>{note}</Text> : null}
      <PillButton title={primary} tone="green" trailing={false} onPress={onPrimary} style={{ alignSelf: 'stretch', marginTop: space.xl }} height={56} />
      <Pressable onPress={onHome} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', marginTop: space.sm }}>
        <Text style={{ color: colors.gold, fontWeight: '600', textDecorationLine: 'underline' }}>Kembali ke Beranda</Text>
      </Pressable>
    </View>
  );
}
