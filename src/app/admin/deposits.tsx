import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { DepositRow } from '@/components/DepositRow';
import { Card, Empty, Screen, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Deposit } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

type F = 'flagged' | 'rejected' | 'pending' | 'all';
const FS: { k: F; label: string }[] = [{ k: 'flagged', label: 'Ditandai' }, { k: 'rejected', label: 'Ditolak' }, { k: 'pending', label: 'Pending klaim' }, { k: 'all', label: 'Semua' }];

export default function AdminDeposits() {
  const [f, setF] = useState<F>('flagged');
  const [rows, setRows] = useState<Deposit[]>([]);
  const load = useCallback(async (k: F = f) => {
    let q = supabase.from('deposits').select('*, machines(machine_name, machine_code), products(product_name)').order('created_at', { ascending: false }).limit(100);
    if (k === 'flagged') q = q.eq('flagged', true);
    if (k === 'rejected') q = q.eq('status', 'rejected');
    if (k === 'pending') q = q.eq('status', 'pending');
    const { data } = await q;
    setRows((data as Deposit[]) ?? []);
  }, [f]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen>
      <TopBar title="Transaksi" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: space.md }}>
        {FS.map((x) => (
          <Pressable key={x.k} onPress={() => { setF(x.k); load(x.k); }} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: f === x.k ? colors.primary : colors.surface }}>
            <Text style={{ color: f === x.k ? colors.white : colors.text, fontWeight: '700' }}>{x.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[font.tiny, { marginBottom: space.sm }]}>Transaksi tidak bisa diubah atau dihapus. Koreksi dilakukan lewat penyesuaian poin beralasan di menu Pengguna.</Text>
      <Card style={{ paddingVertical: 4 }}>
        {rows.length === 0 ? <Empty icon="checkmark-done" title="Tidak ada data" /> : rows.map((d) => (
          <View key={d.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <DepositRow d={{ ...d, product_name: d.products?.product_name, machine_name: d.machines?.machine_name }} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: d.id } })} />
            {d.flag_reason ? <Text style={{ color: colors.warning, fontSize: 12, marginBottom: 8 }}>⚑ {d.flag_reason}</Text> : null}
          </View>
        ))}
      </Card>
    </Screen>
  );
}
