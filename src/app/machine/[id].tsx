import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BinIllustration } from '@/components/BinIllustration';
import { Button, Card, Empty, Loading, Pill, Row, Screen, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Machine } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

export default function MachineDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [m, setM] = useState<Machine | null | undefined>(undefined);
  useEffect(() => {
    supabase.from('machines').select('*').eq('id', id).maybeSingle().then(({ data }) => {
      const row = data as Machine | null;
      if (row) row.is_online = !!row.last_seen_at && Date.now() - new Date(row.last_seen_at).getTime() < 120000;
      setM(row);
    });
  }, [id]);
  if (m === undefined) return <Screen><TopBar title="Detail mesin" /><Loading /></Screen>;
  if (!m) return <Screen><TopBar title="Detail mesin" /><Empty icon="alert-circle-outline" title="Mesin tidak ditemukan" /></Screen>;
  const fill = Math.round(Number(m.fill_percentage));
  return (
    <Screen>
      <TopBar title={m.machine_name} />
      <Card style={{ alignItems: 'center' }}>
        <BinIllustration width={230} active={m.is_online} />
        <View style={{ flexDirection: 'row', gap: 6, marginTop: space.sm }}>
          <Pill label={m.is_online ? 'Online' : 'Offline'} tone={m.is_online ? 'green' : 'gray'} />
          <Pill label={m.operational_status === 'full' ? 'Penuh' : m.operational_status === 'active' ? 'Tersedia' : m.operational_status} tone={m.operational_status === 'active' ? 'green' : 'red'} />
        </View>
      </Card>
      <Card style={{ marginTop: space.md }}>
        <Text style={font.h3}>Kapasitas tong</Text>
        <View style={{ height: 14, backgroundColor: colors.border, borderRadius: radius.pill, marginTop: space.sm, overflow: 'hidden' }}>
          <View style={{ width: `${fill}%`, height: '100%', backgroundColor: fill >= 95 ? colors.danger : fill >= 80 ? colors.warning : colors.secondary }} />
        </View>
        <Text style={font.small}>Terisi {fmtInt(fill)}% · mesin berhenti menerima di 95% dan normal lagi di bawah 90%.</Text>
      </Card>
      <Card style={{ marginTop: space.md }}>
        <Row label="ID mesin" value={m.machine_code} mono />
        <Row label="Lokasi" value={m.location || '-'} />
        <Row label="Terakhir terhubung" value={fmtDateTime(m.last_seen_at)} />
        <Row label="Firmware" value={m.firmware_version ?? '-'} />
      </Card>
      {m.latitude != null && m.longitude != null ? (
        <Button title="Buka rute di peta" icon="navigate" variant="secondary" style={{ marginTop: space.md }}
          onPress={() => Linking.openURL(`https://www.openstreetmap.org/?mlat=${m.latitude}&mlon=${m.longitude}#map=18/${m.latitude}/${m.longitude}`)} />
      ) : null}
      <Button title="Scan mesin ini" icon="scan" onPress={() => router.push('/scanner')} style={{ marginTop: space.sm }} />
    </Screen>
  );
}
