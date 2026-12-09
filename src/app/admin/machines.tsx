import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Field, Pill, Screen, SectionTitle, TopBar } from '@/components/ui';
import { callApi } from '@/lib/api';
import { fmtDateTime, fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Machine } from '@/lib/types';
import { colors, font, space } from '@/theme';

export default function AdminMachines() {
  const [list, setList] = useState<Machine[]>([]);
  const [form, setForm] = useState({ machine_code: '', machine_name: '', location: '', latitude: '', longitude: '' });
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<{ code: string; hex: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('machines').select('*').order('machine_code');
    setList((data as Machine[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const create = async () => {
    setErr(null); setBusy(true);
    const r = await callApi('/admin/machines', { ...form, machine_code: form.machine_code.trim().toUpperCase() });
    setBusy(false);
    if (!r.ok) return setErr(r.message ?? 'Gagal');
    setSecret({ code: r.data.machine.machine_code, hex: r.data.secret_hex });
    setForm({ machine_code: '', machine_name: '', location: '', latitude: '', longitude: '' });
    load();
  };
  const rotate = (m: Machine) => Alert.alert('Ganti secret?', `Firmware ${m.machine_code} harus diperbarui dengan secret baru, kalau tidak mesin akan ditolak server.`, [
    { text: 'Batal' },
    { text: 'Ganti', style: 'destructive', onPress: async () => {
      const r = await callApi('/admin/machines/rotate-secret', { machine_id: m.id });
      if (r.ok) setSecret({ code: m.machine_code, hex: r.data.secret_hex }); else Alert.alert('Gagal', r.message);
    } },
  ]);
  const setStatus = async (m: Machine, s: Machine['operational_status']) => {
    const { error } = await supabase.from('machines').update({ operational_status: s }).eq('id', m.id);
    if (error) Alert.alert('Gagal', error.message); else load();
  };

  return (
    <Screen>
      <TopBar title="Mesin RVM" />
      {secret ? (
        <Card style={{ backgroundColor: colors.warningBg, marginBottom: space.md }}>
          <Text style={[font.h3, { color: colors.warning }]}>Secret HMAC {secret.code}</Text>
          <Text selectable style={{ fontFamily: 'monospace', fontSize: 13, marginVertical: 8, color: colors.text }}>{secret.hex}</Text>
          <Text style={font.small}>Tulis ke firmware (WU_MACHINE_SECRET) sekarang. Server tidak akan menampilkannya lagi. Jangan dibagikan.</Text>
          <Button title="Sudah saya simpan" variant="secondary" onPress={() => setSecret(null)} style={{ marginTop: space.sm }} />
        </Card>
      ) : null}
      {list.map((m) => {
        const online = !!m.last_seen_at && Date.now() - new Date(m.last_seen_at).getTime() < 120000;
        return (
          <Card key={m.id} style={{ marginBottom: space.sm }}>
            <Text style={[font.body, { fontWeight: '800' }]}>{m.machine_name}</Text>
            <Text style={font.tiny}>{m.machine_code} · {m.location || 'tanpa lokasi'} · fw {m.firmware_version ?? '-'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginVertical: 8, flexWrap: 'wrap' }}>
              <Pill label={online ? 'Online' : 'Offline'} tone={online ? 'green' : 'gray'} />
              <Pill label={m.operational_status} tone={m.operational_status === 'active' ? 'green' : m.operational_status === 'full' ? 'red' : 'yellow'} />
              <Pill label={`Terisi ${fmtInt(m.fill_percentage)}%`} tone={Number(m.fill_percentage) >= 95 ? 'red' : 'gray'} />
            </View>
            <Text style={font.tiny}>Terakhir terhubung: {fmtDateTime(m.last_seen_at)}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
              {m.operational_status !== 'maintenance'
                ? <Button title="Mode perawatan" variant="ghost" onPress={() => setStatus(m, 'maintenance')} style={{ flex: 1 }} />
                : <Button title="Aktifkan" variant="secondary" onPress={() => setStatus(m, 'active')} style={{ flex: 1 }} />}
              <Button title="Ganti secret" variant="danger" onPress={() => rotate(m)} style={{ flex: 1 }} />
            </View>
          </Card>
        );
      })}
      <SectionTitle title="Daftarkan mesin baru" />
      <Card>
        <Field label="ID mesin (WST-XXX-0000)" value={form.machine_code} onChangeText={(v) => setForm({ ...form, machine_code: v })} autoCapitalize="characters" placeholder="WST-SBY-0001" />
        <Field label="Nama mesin" value={form.machine_name} onChangeText={(v) => setForm({ ...form, machine_name: v })} placeholder="WasteUp Surabaya 001" />
        <Field label="Lokasi" value={form.location} onChangeText={(v) => setForm({ ...form, location: v })} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Field label="Latitude" value={form.latitude} onChangeText={(v) => setForm({ ...form, latitude: v })} keyboardType="numeric" /></View>
          <View style={{ flex: 1 }}><Field label="Longitude" value={form.longitude} onChangeText={(v) => setForm({ ...form, longitude: v })} keyboardType="numeric" /></View>
        </View>
        {err ? <Banner tone="danger" icon="alert" text={err} /> : null}
        <Button title="Daftarkan & buat secret" onPress={create} loading={busy} />
        <Text style={[font.tiny, { marginTop: 6 }]}>Mesin tanpa koordinat tidak tampil di peta pengguna.</Text>
      </Card>
    </Screen>
  );
}
