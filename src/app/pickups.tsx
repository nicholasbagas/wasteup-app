import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { PillButton } from '@/components/Brand';
import { Card, Empty, Screen, SkeletonList, TopBar } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { fmtKg, PICKUP_STATUS } from '@/lib/pickup';
import { supabase } from '@/lib/supabase';
import type { PickupRequest } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

/** Riwayat penjemputan milik pengguna (RLS: hanya baris sendiri). */
export default function Pickups() {
  const [rows, setRows] = useState<PickupRequest[] | null>(null);
  useFocusEffect(useCallback(() => {
    supabase.from('pickup_requests').select('*').order('created_at', { ascending: false }).limit(100)
      .then(({ data }: { data: PickupRequest[] | null }) => setRows(data ?? []));
  }, []));
  return (
    <Screen>
      <TopBar title="Riwayat Penjemputan" />
      {rows === null ? <SkeletonList rows={3} /> : rows.length === 0 ? (
        <Empty icon="car-outline" title="Belum ada penjemputan" text="Ajukan penjemputan dan petugas WasteUp akan mengambil sampah daur ulangmu." />
      ) : rows.map((p) => {
        const st = PICKUP_STATUS[p.status];
        return (
          <Card key={p.id} onPress={() => router.push({ pathname: '/pickup/[id]', params: { id: p.id } })} style={{ marginBottom: space.sm, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: st.bg, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={p.status === 'ready' ? 'checkmark-done' : p.status === 'cancelled' ? 'close' : 'time'} size={20} color={st.color} />
            </View>
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>#{p.code}</Text>
              <Text style={font.tiny}>Botol plastik · {p.status === 'ready' ? `${fmtKg(p.verified_weight_kg)} ditimbang petugas` : p.status === 'cancelled' ? 'dibatalkan' : 'menunggu ditimbang'}</Text>
              <Text style={font.tiny}>{fmtDateTime(p.created_at)}</Text>
            </View>
            <View style={{ borderRadius: radius.pill, backgroundColor: st.bg, paddingHorizontal: 10, paddingVertical: 3 }}>
              <Text style={{ color: st.color, fontSize: 11, fontWeight: '800' }}>{p.status === 'ready' ? 'READY' : st.label}</Text>
            </View>
          </Card>
        );
      })}
      <PillButton title="Ajukan Penjemputan Baru" trailing={false} height={52} style={{ marginTop: space.lg }} onPress={() => router.push('/pickup')} />
    </Screen>
  );
}
