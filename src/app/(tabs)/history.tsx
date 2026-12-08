import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { DepositRow } from '@/components/DepositRow';
import { Button, Card, Empty, Screen } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Deposit } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, space } from '@/theme';

type Filter = 'today' | 'week' | 'month' | 'all';
const FILTERS: { k: Filter; label: string }[] = [
  { k: 'today', label: 'Hari ini' }, { k: 'week', label: 'Minggu ini' }, { k: 'month', label: 'Bulan ini' }, { k: 'all', label: 'Semua' },
];
const PAGE = 30;

function since(f: Filter): string | null {
  const d = new Date();
  if (f === 'all') return null;
  d.setHours(0, 0, 0, 0);
  if (f === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Senin
  if (f === 'month') d.setDate(1);
  return d.toISOString();
}

export default function History() {
  const [filter, setFilter] = useState<Filter>('all');
  const [rows, setRows] = useState<Deposit[]>([]);
  const [more, setMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const version = useWallet((s) => s.version);

  const load = useCallback(async (from = 0, f: Filter = filter) => {
    let q = supabase.from('deposits').select('*, machines(machine_name, machine_code), products(product_name)')
      .order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    const s = since(f);
    if (s) q = q.gte('created_at', s);
    const { data } = await q;
    const list = (data as Deposit[]) ?? [];
    setRows((prev) => (from === 0 ? list : [...prev, ...list]));
    setMore(list.length === PAGE);
  }, [filter]);
  useFocusEffect(useCallback(() => { load(0); }, [load, version]));

  const accepted = rows.filter((r) => r.accepted);
  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(0); setRefreshing(false); }}>
      <Text style={[font.h1, { marginBottom: space.md }]}>Riwayat</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.md }}>
        {FILTERS.map((f) => (
          <Pressable key={f.k} onPress={() => { setFilter(f.k); load(0, f.k); }}
            style={{ paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, marginRight: 8, backgroundColor: filter === f.k ? colors.primary : colors.white, borderWidth: 1, borderColor: filter === f.k ? colors.primary : colors.border }}>
            <Text style={{ color: filter === f.k ? colors.white : colors.text, fontWeight: '700' }}>{f.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.md }}>
        <Card style={{ flex: 1, padding: space.md }}><Text style={font.h3}>{fmtInt(accepted.length)}</Text><Text style={font.tiny}>botol diterima (dimuat)</Text></Card>
        <Card style={{ flex: 1, padding: space.md }}><Text style={font.h3}>{fmtInt(accepted.reduce((a, r) => a + r.points, 0))}</Text><Text style={font.tiny}>poin (dimuat)</Text></Card>
      </View>
      <Card style={{ paddingVertical: 4 }}>
        {rows.length === 0 ? <Empty icon="time-outline" title="Belum ada setoran" text="Riwayat penyetoran botol pada periode ini kosong." /> : rows.map((d) => (
          <View key={d.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <DepositRow d={{ ...d, product_name: d.products?.product_name, machine_name: d.machines?.machine_name }} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: d.id } })} />
          </View>
        ))}
      </Card>
      {more ? <Button title="Muat lebih banyak" variant="ghost" onPress={() => load(rows.length)} style={{ marginTop: space.md }} /> : null}
    </Screen>
  );
}
