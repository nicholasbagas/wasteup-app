import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BottleBadge, Gradient, GoldCoin, LeafGlow, Segmented } from '@/components/Brand';
import { Banner, Button, Card, Empty, Screen, Skeleton, SkeletonList, Stat, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtWeight, LEDGER_LABEL } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { LedgerRow, WalletActivity } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { colors, font, gradients, radius, space } from '@/theme';

const PAGE = 30;

export default function WalletScreen() {
  const wallet = useWallet((s) => s.wallet);
  const sync = useWallet((s) => s.sync);
  const version = useWallet((s) => s.version);
  const [rows, setRows] = useState<LedgerRow[] | null>(null);
  const [more, setMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'history' | 'stats'>(params.tab === 'about' ? 'stats' : 'history');

  const [last, setLast] = useState<WalletActivity | null>(null);
  const load = useCallback(async (from = 0) => {
    // seq memecah urutan baris yang created_at-nya sama (semua botol satu struk dicatat dalam satu transaksi).
    const [{ data }, act] = await Promise.all([
      supabase.from('point_ledger').select('*').order('created_at', { ascending: false }).order('seq', { ascending: false }).range(from, from + PAGE - 1),
      from === 0 ? supabase.from('wallet_activity').select('*').order('created_at', { ascending: false }).order('last_seq', { ascending: false }).limit(1) : Promise.resolve(null),
    ]);
    const list = (data as LedgerRow[]) ?? [];
    setRows((prev) => (from === 0 || !prev ? list : [...prev, ...list]));
    setMore(list.length === PAGE);
    if (act) setLast(((act.data as WalletActivity[]) ?? [])[0] ?? null);
  }, []);
  useFocusEffect(useCallback(() => { load(0); }, [load, version]));

  // Transaksi terakhir = total satu struk (mis. 4 botol = +158), bukan satu botol.
  const lastGain = last && last.points > 0 ? last.points : null;
  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await Promise.all([load(0), useWallet.getState().load()]); setRefreshing(false); }}>
      <TopBar title="Dompet Poin" />
      {sync === 'offline' ? <Banner tone="warning" icon="cloud-offline" text="Menunggu sinkronisasi. Tarik ke bawah untuk memuat ulang saldo dari server." /> : null}
      <Gradient stops={gradients.hero} style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: colors.borderHi }}>
        <LeafGlow size={150} style={{ right: 60, top: -50 }} opacity={0.18} />
        <View style={{ padding: space.xl, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '600' }}>Saldo Poin</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 4, columnGap: 12 }}>
              {wallet ? <Text style={{ color: colors.white, fontSize: 42, fontWeight: '800', flexShrink: 1 }} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15} accessibilityLabel={`${fmtInt(wallet.balance)} poin`}>{fmtInt(wallet.balance)}</Text> : <Skeleton width={110} height={40} />}
              {lastGain ? (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="arrow-up" size={16} color={colors.secondary} />
                  <Text style={{ color: colors.secondary, fontWeight: '700', fontSize: 16 }}>+{fmtInt(lastGain)}</Text>
                </View>
              ) : null}
            </View>
          </View>
          <GoldCoin size={84} stack />
        </View>
      </Gradient>

      <View style={{ marginTop: space.lg }}>
        <Segmented items={[{ k: 'history', label: 'Riwayat' }, { k: 'stats', label: 'Tentang Poin' }]} value={tab} onChange={setTab} />
      </View>

      {tab === 'history' ? (
        <>
          <Card style={{ paddingVertical: 4, marginTop: space.md }}>
            {rows === null ? <SkeletonList rows={4} /> : rows.length === 0 ? <Empty icon="receipt-outline" title="Belum ada mutasi poin" text="Setelah setoran pertamamu dikonfirmasi server, poinnya tercatat di sini." action="Scan QR mesin" onAction={() => router.push('/scanner')} /> : rows.map((r, i) => {
              const plus = r.points_change > 0;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  onPress={() => router.push(r.transaction_type === 'deposit' || r.transaction_type === 'claim'
                    ? { pathname: '/transaction/[id]', params: { id: r.reference_id } }
                    : r.transaction_type === 'redeem' || r.transaction_type === 'redeem_refund'
                      ? { pathname: '/redemption/[id]', params: { id: r.reference_id } }
                      : { pathname: '/transaction/[id]', params: { id: r.id, ledger: '1' } })}
                  style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}
                >
                  {r.transaction_type === 'deposit' || r.transaction_type === 'claim' ? <BottleBadge size={40} /> : (
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: plus ? colors.mint : colors.dangerBg, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={r.transaction_type === 'redeem' ? 'gift' : r.transaction_type === 'redeem_refund' ? 'refresh' : plus ? 'add' : 'remove'} size={20} color={plus ? colors.secondary : colors.danger} />
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: space.md }}>
                    <Text style={[font.body, { fontWeight: '600' }]} numberOfLines={2}>{r.transaction_type === 'deposit' ? 'Setoran Botol Plastik' : LEDGER_LABEL[r.transaction_type]}</Text>
                    <Text style={font.tiny} numberOfLines={2}>{fmtDateTime(r.created_at)}{r.note ? ` · ${r.note}` : ''}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontWeight: '700', fontSize: 15, color: plus ? colors.secondary : colors.danger }}>
                      {plus ? '+' : ''}{fmtInt(r.points_change)} Poin
                    </Text>
                    <Text style={[font.tiny, { color: colors.textFaint }]}>Saldo {fmtInt(r.balance_after)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </Card>
          {more && rows && rows.length > 0 ? <Button title="Muat lebih banyak" variant="ghost" onPress={() => load(rows.length)} style={{ marginTop: space.md }} /> : null}
        </>
      ) : (
        <View style={{ marginTop: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Stat icon="arrow-down-circle" label="Total poin masuk" value={`+${fmtInt(wallet?.total_earned)}`} />
            <Stat icon="arrow-up-circle" label="Total poin keluar" value={wallet?.total_spent ? `−${fmtInt(wallet.total_spent)}` : "0"} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            <Stat icon="water" label="Total botol disetor" value={fmtInt(wallet?.total_bottles)} />
            <Stat icon="scale" label="Total berat terkumpul" value={fmtWeight(wallet?.total_weight_g)} />
          </View>
          <Card style={{ marginTop: space.sm, padding: space.md }}>
            <Text style={[font.body, { fontWeight: '700' }]}>Dari mana poin ini?</Text>
            <Text style={[font.small, { marginTop: 4 }]}>Setiap botol yang diterima mesin dihitung ulang oleh server dari berat dan volumenya, lalu dicatat permanen. Saldo hanya berubah setelah server mengonfirmasi.</Text>
          </Card>
          <Card style={{ marginTop: space.sm }}>
            <Text style={{ color: colors.gold, fontWeight: '700' }}>Contoh perhitungan</Text>
            {[['Botol 600 ml, 16,4 g, dikenali', '28'], ['Botol 600 ml, hanya ukuran', '14'], ['Botol 1,5 L, 35 g, dikenali', '65'], ['Botol masih berisi', '0']].map(([a, b], i, arr) => (
              <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderBottomColor: colors.border, gap: 12 }}>
                <Text style={[font.small, { flex: 1 }]}>{a}</Text><Text style={{ fontWeight: '800', color: b === '0' ? colors.textMuted : colors.secondary }}>{b} Poin</Text>
              </View>
            ))}
          </Card>
          <Card style={{ marginTop: space.sm }}>
            <Text style={[font.body, { fontWeight: '700' }]}>Menukar poin</Text>
            <Text style={[font.small, { marginTop: 4 }]}>Poin bisa ditukar dengan saldo e-wallet atau voucher belanja di menu Reward. Poin dipotong saat kamu konfirmasi; bila penukaran gagal diproses, poin dikembalikan penuh.</Text>
          </Card>
        </View>
      )}

      <View style={{ marginTop: space.lg, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg }}>
        <Text style={{ color: colors.gold, fontWeight: '700', fontSize: 14 }}>Rumus Perhitungan Poin</Text>
        <Text style={[font.small, { marginTop: 6, color: colors.text }]}>Poin = (gram × 1 + ml/100 × 2) × (dikenali ? 1 : 0,5) × pengali kampanye (normal 1×)</Text>
        <Text style={[font.tiny, { marginTop: 6 }]}>Dibulatkan, 1–120 poin per botol. Botol ditolak = 0 poin.</Text>
      </View>
    </Screen>
  );
}
