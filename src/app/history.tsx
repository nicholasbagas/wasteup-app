import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/AppText';
import { FilterChip } from '@/components/Brand';
import { DepositRow } from '@/components/DepositRow';
import { Button, Card, Empty, Screen, SkeletonList, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Deposit } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, space } from '@/theme';

type Filter = 'all' | 'success' | 'pending' | 'rejected';
const FILTERS: { k: Filter; label: string }[] = [
  { k: 'all', label: 'Semua' }, { k: 'success', label: 'Berhasil' }, { k: 'pending', label: 'Menunggu' }, { k: 'rejected', label: 'Ditolak' },
];
const PAGE = 30;

export default function History() {
  const [filter, setFilter] = useState<Filter>('all');
  const [rows, setRows] = useState<Deposit[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [more, setMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const version = useWallet((s) => s.version);

  const load = useCallback(async (from = 0, f: Filter = filter) => {
    let q = supabase.from('deposits').select('*, machines(machine_name, machine_code), products(product_name)')
      .order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    if (f === 'success') q = q.eq('status', 'success');
    if (f === 'pending') q = q.in('status', ['pending', 'awaiting_sync']);
    if (f === 'rejected') q = q.eq('accepted', false);
    const { data } = await q;
    const list = (data as Deposit[]) ?? [];
    setRows((prev) => (from === 0 ? list : [...prev, ...list]));
    setMore(list.length === PAGE);
    setLoaded(true);
  }, [filter]);
  useFocusEffect(useCallback(() => { load(0); }, [load, version]));

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(0); setRefreshing(false); }}>
      <TopBar title="Riwayat Transaksi" right={
        <Pressable accessibilityRole="button" accessibilityLabel="Point Wallet" onPress={() => router.push('/points')} hitSlop={8}
          style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderHi }}>
          <Ionicons name="wallet-outline" size={18} color={colors.gold} />
        </Pressable>
      } />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.lg, flexGrow: 0 }}>
        {FILTERS.map((f) => <FilterChip key={f.k} label={f.label} on={filter === f.k} onPress={() => { setFilter(f.k); setLoaded(false); load(0, f.k); }} />)}
      </ScrollView>
      <Card style={{ paddingVertical: 4 }}>
        {!loaded ? <SkeletonList rows={5} /> : rows.length === 0 ? (
          <Empty icon="time-outline" title={filter === 'all' ? 'Belum ada setoran' : 'Tidak ada transaksi'} text={filter === 'all' ? 'Scan QR di mesin untuk setoran pertamamu.' : 'Tidak ada transaksi dengan status ini.'} action={filter === 'all' ? 'Scan QR mesin' : undefined} onAction={() => router.push('/scanner')} />
        ) : rows.map((d, i) => (
          <View key={d.id} style={{ borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
            <DepositRow d={{ ...d, product_name: d.products?.product_name, machine_name: d.machines?.machine_name }} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: d.id } })} />
          </View>
        ))}
      </Card>
      {more ? <Button title="Muat lebih banyak" variant="ghost" onPress={() => load(rows.length)} style={{ marginTop: space.md }} /> : null}
      {loaded && !more && rows.length > 0 ? <Text style={[font.tiny, { textAlign: 'center', marginTop: space.lg }]}>Tidak ada transaksi lainnya</Text> : null}
    </Screen>
  );
}
