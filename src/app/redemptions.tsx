import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { FilterChip } from '@/components/Brand';
import { RedemptionRow } from '@/components/RedemptionRow';
import { Card, Empty, Screen, SkeletonList, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Redemption } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { space } from '@/theme';

type F = 'all' | 'processing' | 'completed' | 'rejected';
const FILTERS: { k: F; label: string }[] = [{ k: 'all', label: 'Semua' }, { k: 'processing', label: 'Diproses' }, { k: 'completed', label: 'Selesai' }, { k: 'rejected', label: 'Ditolak' }];

export default function Redemptions() {
  const [f, setF] = useState<F>('all');
  const [rows, setRows] = useState<Redemption[] | null>(null);
  const version = useWallet((s) => s.version);
  const load = useCallback(async (k: F = f) => {
    let q = supabase.from('redemptions').select('*').order('created_at', { ascending: false }).limit(100);
    if (k !== 'all') q = q.eq('status', k);
    const { data } = await q;
    setRows((data as Redemption[]) ?? []);
  }, [f]);
  useFocusEffect(useCallback(() => { load(); }, [load, version]));
  return (
    <Screen onRefresh={() => load()}>
      <TopBar title="Riwayat Penukaran" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.lg, flexGrow: 0 }}>
        {FILTERS.map((x) => <FilterChip key={x.k} label={x.label} on={f === x.k} onPress={() => { setF(x.k); setRows(null); load(x.k); }} />)}
      </ScrollView>
      <Card style={{ paddingVertical: 4 }}>
        {rows === null ? <SkeletonList rows={3} /> : rows.length === 0 ? (
          <Empty icon="gift-outline" title="Belum ada penukaran" text="Tukar poinmu dengan saldo e-wallet, voucher belanja, atau hadiah lain di menu Reward." action="Buka Reward" onAction={() => router.push('/reward')} />
        ) : rows.map((r, i) => <RedemptionRow key={r.id} r={r} last={i === rows.length - 1} />)}
      </Card>
    </Screen>
  );
}
