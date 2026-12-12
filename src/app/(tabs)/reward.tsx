import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions, Platform } from 'react-native';
import { Text } from '@/components/AppText';
import { Gradient, ProviderTile, Segmented } from '@/components/Brand';
import { RedemptionRow } from '@/components/RedemptionRow';
import { Floating, GiftBox, Sparkles } from '@/components/Celebrate';
import { Card, Empty, Screen, SectionTitle, Skeleton } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Redemption, Reward, RewardCategory } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { colors, font, gradients, radius, space } from '@/theme';

/**
 * Reward — langkah 1–2 alur penukaran: buka Reward → pilih E-Wallet / Voucher → pilih penyedia.
 * Katalog dibaca dari server (tabel rewards, diatur admin). Poin dipotong di server saat konfirmasi.
 */
export default function RewardTab() {
  const wallet = useWallet((s) => s.wallet);
  const version = useWallet((s) => s.version);
  const [cat, setCat] = useState<RewardCategory>('ewallet');
  const [list, setList] = useState<Reward[] | null>(null);
  const [hist, setHist] = useState<Redemption[] | null>(null);
  const { width: winW } = useWindowDimensions();
  // Lebar grid diukur langsung (onLayout) supaya selalu 2 kolom, termasuk di browser yang punya scrollbar.
  const [gridW, setGridW] = useState(0);
  const fallbackW = (Platform.OS === 'web' ? Math.min(winW, 440) : winW) - space.lg * 2 - 16;
  const tileW = Math.floor(((gridW || fallbackW) - space.md) / 2);

  const load = useCallback(async () => {
    const [{ data: r }, { data: h }] = await Promise.all([
      supabase.from('rewards').select('*').eq('active_status', true).order('sort_order').order('nominal_rp'),
      supabase.from('redemptions').select('*').order('created_at', { ascending: false }).limit(3),
    ]);
    setList((r as Reward[]) ?? []);
    setHist((h as Redemption[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  // Satu kotak per penyedia, dengan harga poin termurah ("Mulai dari").
  const providers = useMemo(() => {
    const m = new Map<string, { provider: string; color: string; image: string | null; min: number; count: number; sort: number }>();
    for (const r of list ?? []) {
      if (r.category !== cat) continue;
      const p = m.get(r.provider);
      if (!p) m.set(r.provider, { provider: r.provider, color: r.brand_color, image: r.image_url, min: r.cost_points, count: 1, sort: r.sort_order });
      else { p.min = Math.min(p.min, r.cost_points); p.count += 1; }
    }
    return [...m.values()].sort((a, b) => a.sort - b.sort || a.provider.localeCompare(b.provider));
  }, [list, cat]);

  return (
    <Screen onRefresh={load}>
      <Text style={[font.h2, { textAlign: 'center', marginBottom: space.lg }]} accessibilityRole="header">Reward</Text>

      {/* Banner emas dengan kado melayang */}
      <Gradient stops={gradients.gold} style={{ borderRadius: radius.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg, minHeight: 140 }}>
          <View style={{ flex: 1, paddingVertical: space.lg }}>
            <Text style={{ color: colors.onGold, fontSize: 19, fontWeight: '800', lineHeight: 25 }}>Tukar Poinmu{'\n'}jadi hadiah menarik!</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginTop: space.md, backgroundColor: 'rgba(30,22,4,0.12)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Ionicons name="star" size={14} color={colors.onGold} />
              <Text style={{ color: colors.onGold, fontWeight: '700', marginLeft: 6 }}>{wallet ? `${fmtInt(wallet.balance)} Poin` : '…'}</Text>
            </View>
          </View>
          <View style={{ width: 140, height: 140, alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={140} />
            <Floating><GiftBox size={112} /></Floating>
          </View>
        </View>
      </Gradient>

      <View style={{ marginTop: space.lg }}>
        <Segmented items={[{ k: 'ewallet', label: 'E-Wallet' }, { k: 'voucher', label: 'Voucher' }, { k: 'other', label: 'Lainnya' }]} value={cat} onChange={setCat} />
      </View>
      <Text style={[font.small, { marginTop: space.md }]}>
        {cat === 'ewallet' ? 'Pilih e-wallet tujuan saldo.' : cat === 'voucher' ? 'Pilih toko online atau minimarket untuk kode voucher.' : 'Pulsa, donasi lingkungan, dan hadiah lain dari mitra.'}
      </Text>

      {/* Grid penyedia */}
      <View onLayout={(e) => setGridW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.md }}>
        {list === null ? [0, 1, 2, 3].map((i) => <Skeleton key={i} width={tileW} height={170} radius={16} />) : providers.map((p) => {
          const enough = (wallet?.balance ?? 0) >= p.min;
          return (
            <Pressable key={p.provider} accessibilityRole="button" accessibilityLabel={`${p.provider}, mulai dari ${fmtInt(p.min)} poin`}
              onPress={() => router.push({ pathname: '/redeem/[provider]', params: { provider: p.provider, category: cat } })}
              style={({ pressed }) => [{ width: tileW, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 8 }, pressed && { transform: [{ scale: 0.97 }], borderColor: colors.gold }]}>
              <ProviderTile provider={p.provider} color={p.color} imageUrl={p.image} />
              <View style={{ paddingHorizontal: 4, paddingTop: 8, paddingBottom: 4 }}>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{p.provider} · {p.count} nominal</Text>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14, marginTop: 2 }}>Mulai dari</Text>
                <Text style={{ color: enough ? colors.gold : colors.textMuted, fontWeight: '800', fontSize: 15 }}>{fmtInt(p.min)} Poin</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {list && providers.length === 0 ? <Empty icon="gift-outline" title="Belum ada hadiah" text="Katalog hadiah kategori ini belum dibuka." /> : null}

      <View style={{ flexDirection: 'row', marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.secondary} style={{ marginTop: 1 }} />
        <Text style={[font.small, { flex: 1, marginLeft: 8 }]}>Penukaran diproses tim WasteUp setelah kamu konfirmasi. Kalau gagal diproses, poinmu dikembalikan penuh.</Text>
      </View>

      <SectionTitle title="Riwayat Penukaran" action={hist && hist.length ? 'Lihat Semua' : undefined} onAction={() => router.push('/redemptions')} />
      <Card style={{ paddingVertical: 4 }}>
        {hist === null ? <Skeleton height={48} style={{ marginVertical: 10 }} /> : hist.length === 0 ? (
          <Text style={[font.small, { paddingVertical: space.md, textAlign: 'center' }]}>Belum ada penukaran.</Text>
        ) : hist.map((h, i) => <RedemptionRow key={h.id} r={h} last={i === hist.length - 1} />)}
      </Card>

      <Card style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center' }} onPress={() => router.push({ pathname: '/points', params: { tab: 'about' } })}>
        <Ionicons name="help-circle-outline" size={22} color={colors.secondary} />
        <Text style={[font.body, { flex: 1, marginLeft: space.md, fontWeight: '600' }]}>Bagaimana poin dihitung?</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>
    </Screen>
  );
}

