import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { MachineMap } from '@/components/MachineMap';
import { Banner, Card, Empty, Pill, Screen, TopBar, Button } from '@/components/ui';
import { fmtDistance, fmtInt, haversineKm } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Machine } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

export default function Machines() {
  const [list, setList] = useState<Machine[] | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  // Selama jari menyentuh peta, halaman tidak ikut menggulir: geseran hanya menggerakkan peta.
  const [onMap, setOnMap] = useState(false);
  const [locDenied, setLocDenied] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    (async () => {
      const { data } = await supabase.from('machine_map').select('*').order('machine_name');
      setList((data as Machine[]) ?? []);
    })();
  }, []));

  const askLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return setLocDenied(true);
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  };

  const sorted = useMemo(() => {
    const l = (list ?? []).map((m) => ({ m, km: me && m.latitude != null && m.longitude != null ? haversineKm(me, { lat: m.latitude, lng: m.longitude }) : null }));
    return me ? l.sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9)) : l;
  }, [list, me]);

  return (
    <Screen scrollEnabled={!onMap}>
      <TopBar title="Lokasi mesin" />
      <View style={{ height: 320, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.border }}
        onTouchStart={() => setOnMap(true)} onTouchEnd={() => setOnMap(false)} onTouchCancel={() => setOnMap(false)}>
        {list ? <MachineMap machines={list} me={me} onSelect={setSelected} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: space.sm }}>
        <Legend color={colors.primary} label="Online · tersedia" />
        <Legend color={colors.danger} label="Penuh" />
        <Legend color={colors.textFaint} label="Offline" />
      </View>
      {!me ? (
        locDenied ? <Banner tone="info" icon="location" text="Izin lokasi tidak diberikan. Jarak ke mesin tidak ditampilkan." /> :
          <Button title="Tampilkan jarak dari lokasiku" icon="navigate" variant="secondary" onPress={askLocation} style={{ marginTop: space.md }} />
      ) : null}
      <Text style={[font.h3, { marginTop: space.lg, marginBottom: space.sm }]}>Mesin terdaftar</Text>
      {list && list.length === 0 ? <Empty icon="location-outline" title="Belum ada mesin terdaftar" text="Lokasi mesin akan muncul setelah didaftarkan administrator." /> : null}
      {sorted.map(({ m, km }) => (
        <Card key={m.id} onPress={() => router.push({ pathname: '/machine/[id]', params: { id: m.id } })}
          style={{ marginBottom: space.sm, padding: space.md, borderWidth: selected === m.id ? 2 : 0, borderColor: colors.primary }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="hardware-chip" size={22} color={colors.primary} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{m.machine_name}</Text>
              <Text style={font.tiny}>{m.machine_code} · {m.location}</Text>
            </View>
            {km != null ? <Text style={{ fontWeight: '700', color: colors.textMuted }}>{fmtDistance(km)}</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
            <Pill label={m.is_online ? 'Online' : 'Offline'} tone={m.is_online ? 'green' : 'gray'} />
            <Pill label={m.operational_status === 'full' ? 'Penuh' : m.operational_status === 'maintenance' ? 'Perawatan' : 'Tersedia'} tone={m.operational_status === 'active' ? 'green' : m.operational_status === 'full' ? 'red' : 'yellow'} />
            <Pill label={`Terisi ${fmtInt(m.fill_percentage)}%`} tone="gray" />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginRight: 4 }} />
      <Text style={font.tiny}>{label}</Text>
    </View>
  );
}
