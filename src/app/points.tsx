import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Empty, Pill, Screen, SectionTitle, SkeletonList, Stat, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtWeight, LEDGER_LABEL } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { LedgerRow } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, shadow, space } from '@/theme';

const PAGE = 30;

export default function WalletScreen() {
  const wallet = useWallet((s) => s.wallet);
  const sync = useWallet((s) => s.sync);
  const version = useWallet((s) => s.version);
  const [rows, setRows] = useState<LedgerRow[] | null>(null);
  const [more, setMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (from = 0) => {
    const { data } = await supabase.from('point_ledger').select('*').order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    const list = (data as LedgerRow[]) ?? [];
    setRows((prev) => (from === 0 || !prev ? list : [...prev, ...list]));
    setMore(list.length === PAGE);
  }, []);
  useFocusEffect(useCallback(() => { load(0); }, [load, version]));

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await Promise.all([load(0), useWallet.getState().load()]); setRefreshing(false); }}>
      <TopBar title="Poin saya" />
      {sync === 'offline' ? <Banner tone="warning" icon="cloud-offline" text="Menunggu sinkronisasi. Tarik ke bawah untuk memuat ulang saldo dari server." /> : null}
      <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, overflow: 'hidden', ...shadow }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.gold, marginRight: 8 }} />
          <Text style={{ color: '#CDEEDD', fontWeight: '700' }}>Saldo poin WasteUp</Text>
        </View>
        <Text style={{ color: colors.white, fontSize: 44, fontWeight: '900', marginTop: 4 }}>{wallet ? fmtInt(wallet.balance) : '–'} <Text style={{ fontSize: 20 }}>Poin</Text></Text>
        <View style={{ flexDirection: 'row', marginTop: space.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CDEEDD', fontSize: 12 }}>Total poin masuk</Text>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 16 }}>+{fmtInt(wallet?.total_earned)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CDEEDD', fontSize: 12 }}>Total poin keluar</Text>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 16 }}>−{fmtInt(wallet?.total_spent)}</Text>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <Stat icon="water" label="Total botol disetor" value={fmtInt(wallet?.total_bottles)} />
        <Stat icon="barbell" label="Total berat terkumpul" value={fmtWeight(wallet?.total_weight_g)} />
      </View>
      <Card style={{ marginTop: space.md, padding: space.md }}>
        <Text style={[font.body, { fontWeight: '700' }]}>Dari mana poin ini?</Text>
        <Text style={[font.small, { marginTop: 4 }]}>Setiap botol yang diterima mesin dihitung ulang oleh server dari berat dan volumenya, lalu dicatat permanen. Saldo hanya berubah setelah server mengonfirmasi. Ketuk transaksi untuk melihat rinciannya.</Text>
      </Card>

      <SectionTitle title="Mutasi poin" />
      <Card style={{ paddingVertical: 4 }}>
        {rows === null ? <SkeletonList rows={4} /> : rows.length === 0 ? <Empty icon="receipt-outline" title="Belum ada mutasi poin" text="Setelah setoran pertamamu dikonfirmasi server, poinnya tercatat di sini." action="Scan QR mesin" onAction={() => router.push('/scanner')} /> : rows.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => router.push(r.transaction_type === 'deposit' || r.transaction_type === 'claim'
              ? { pathname: '/transaction/[id]', params: { id: r.reference_id } }
              : { pathname: '/transaction/[id]', params: { id: r.id, ledger: '1' } })}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}
          >
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: r.points_change > 0 ? colors.mint : colors.dangerBg, alignItems: 'center', justifyContent: 'center', marginRight: space.md }}>
              <Ionicons name={r.points_change > 0 ? 'arrow-down' : 'arrow-up'} size={18} color={r.points_change > 0 ? colors.primary : colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{LEDGER_LABEL[r.transaction_type]}</Text>
              <Text style={font.tiny}>{fmtDateTime(r.created_at)}{r.note ? ` · ${r.note}` : ''}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontWeight: '800', fontSize: 16, color: r.points_change > 0 ? colors.primary : colors.danger }}>
                {r.points_change > 0 ? '+' : ''}{fmtInt(r.points_change)}
              </Text>
              <Text style={font.tiny}>Saldo: {fmtInt(r.balance_after)}</Text>
            </View>
          </Pressable>
        ))}
      </Card>
      {more && rows && rows.length > 0 ? <Button title="Muat lebih banyak" variant="ghost" onPress={() => load(rows.length)} style={{ marginTop: space.md }} /> : null}
    </Screen>
  );
}
