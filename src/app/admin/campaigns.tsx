import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Field, Screen, SectionTitle, TopBar } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/store/auth';
import { colors, font, space } from '@/theme';

interface Campaign { id: string; campaign_name: string; multiplier: number; start_date: string; end_date: string; active_status: boolean }

export default function AdminCampaigns() {
  const uid = useAuth((s) => s.session?.user.id);
  const [list, setList] = useState<Campaign[]>([]);
  const [name, setName] = useState('');
  const [mult, setMult] = useState('1.5');
  const [days, setDays] = useState('7');
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from('campaigns').select('*').order('start_date', { ascending: false });
    setList((data as Campaign[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const create = async () => {
    setErr(null);
    const m = Number(mult.replace(',', '.'));
    const d = Number(days);
    if (name.trim().length < 3) return setErr('Nama kampanye wajib diisi.');
    if (!(m > 0 && m <= 5)) return setErr('Pengali harus > 0 dan ≤ 5.');
    if (!(d >= 1 && d <= 365)) return setErr('Durasi 1–365 hari.');
    const start = new Date();
    const end = new Date(start.getTime() + d * 86400000);
    const { error } = await supabase.from('campaigns').insert({ campaign_name: name.trim(), multiplier: m, start_date: start.toISOString(), end_date: end.toISOString(), created_by: uid });
    if (error) return setErr(error.message);
    setName(''); load();
  };
  const toggle = async (c: Campaign, v: boolean) => {
    const { error } = await supabase.from('campaigns').update({ active_status: v }).eq('id', c.id);
    if (error) Alert.alert('Gagal', error.message); else load();
  };
  const now = Date.now();
  return (
    <Screen>
      <TopBar title="Kampanye" />
      <Banner tone="info" icon="information-circle" text="Pengali diterapkan server pada setiap botol yang diterima, tanpa mengubah firmware. Bila beberapa kampanye aktif, dipakai pengali tertinggi. Poin per botol tetap maksimal 120." />
      {list.map((c) => {
        const running = c.active_status && now >= new Date(c.start_date).getTime() && now <= new Date(c.end_date).getTime();
        return (
          <Card key={c.id} style={{ marginBottom: space.sm, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { fontWeight: '800' }]}>{c.campaign_name} · × {c.multiplier}</Text>
              <Text style={font.tiny}>{fmtDateTime(c.start_date)} → {fmtDateTime(c.end_date)}</Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: running ? colors.primary : colors.textFaint }}>{running ? 'BERJALAN' : 'tidak berjalan'}</Text>
            </View>
            <Switch value={c.active_status} onValueChange={(v) => toggle(c, v)} trackColor={{ true: colors.secondary }} />
          </Card>
        );
      })}
      <SectionTitle title="Kampanye baru (mulai sekarang)" />
      <Card>
        <Field label="Nama kampanye" value={name} onChangeText={setName} placeholder="Hari Peduli Sampah" />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Field label="Pengali" value={mult} onChangeText={setMult} keyboardType="decimal-pad" /></View>
          <View style={{ flex: 1 }}><Field label="Durasi (hari)" value={days} onChangeText={setDays} keyboardType="number-pad" /></View>
        </View>
        {err ? <Banner tone="danger" icon="alert" text={err} /> : null}
        <Button title="Buat kampanye" onPress={create} />
        <Text style={[font.tiny, { marginTop: 6 }]}>Setiap perubahan tercatat otomatis di log audit.</Text>
      </Card>
    </Screen>
  );
}
