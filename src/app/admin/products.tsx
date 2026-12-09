import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Switch, View, Alert, Pressable } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Field, Screen, SectionTitle, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors, font, radius, space } from '@/theme';

interface Product { id: string; barcode: string; product_name: string; material: 'PET' | 'HDPE'; volume_ml: number; empty_weight_g: number; active_status: boolean }

export default function AdminProducts() {
  const [list, setList] = useState<Product[]>([]);
  const [f, setF] = useState({ barcode: '', product_name: '', material: 'PET' as 'PET' | 'HDPE', volume_ml: '', empty_weight_g: '' });
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data } = await supabase.from('products').select('*').order('product_name');
    setList((data as Product[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const create = async () => {
    setErr(null);
    const v = Number(f.volume_ml), w = Number(f.empty_weight_g.replace(',', '.'));
    if (!/^[0-9]{8,14}$/.test(f.barcode)) return setErr('Barcode 8–14 digit.');
    if (f.product_name.trim().length < 2) return setErr('Nama produk wajib.');
    if (!(v >= 50 && v <= 5000)) return setErr('Volume 50–5000 ml.');
    if (!(w > 0 && w < 200)) return setErr('Berat kosong harus hasil timbangan asli (0–200 g).');
    const { error } = await supabase.from('products').insert({ barcode: f.barcode, product_name: f.product_name.trim(), material: f.material, volume_ml: v, empty_weight_g: w });
    if (error) return setErr(error.code === '23505' ? 'Barcode sudah terdaftar.' : error.message);
    setF({ barcode: '', product_name: '', material: 'PET', volume_ml: '', empty_weight_g: '' }); load();
  };
  return (
    <Screen>
      <TopBar title="Produk barcode" />
      <Banner tone="warning" icon="scale" text="Isi berat kosong dari hasil menimbang botol asli. Poin dibatasi berat kosong × 1,2; botol > berat kosong × 3 dianggap masih berisi." />
      {list.map((p) => (
        <Card key={p.id} style={{ marginBottom: space.sm, flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={[font.body, { fontWeight: '700' }]}>{p.product_name}</Text>
            <Text style={font.tiny}>{p.barcode} · {p.material} · {p.volume_ml} ml · {p.empty_weight_g} g kosong</Text>
          </View>
          <Switch value={p.active_status} trackColor={{ true: colors.secondary }} onValueChange={async (v) => {
            const { error } = await supabase.from('products').update({ active_status: v }).eq('id', p.id);
            if (error) Alert.alert('Gagal', error.message); else load();
          }} />
        </Card>
      ))}
      {list.length === 0 ? <Text style={[font.small, { marginBottom: space.md }]}>Belum ada produk. Barcode yang belum terdaftar tetap diberi faktor 1, memakai batas berat per kelas volume, dan ditandai untuk diperiksa.</Text> : null}
      <SectionTitle title="Tambah produk" />
      <Card>
        <Field label="Barcode (EAN)" value={f.barcode} onChangeText={(v) => setF({ ...f, barcode: v.replace(/\D/g, '') })} keyboardType="number-pad" />
        <Field label="Nama produk" value={f.product_name} onChangeText={(v) => setF({ ...f, product_name: v })} />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: space.md }}>
          {(['PET', 'HDPE'] as const).map((m) => (
            <Pressable key={m} onPress={() => setF({ ...f, material: m })} style={{ flex: 1, padding: 10, borderRadius: radius.md, alignItems: 'center', backgroundColor: f.material === m ? colors.primary : colors.mint }}>
              <Text style={{ fontWeight: '700', color: f.material === m ? colors.white : colors.primary }}>{m}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}><Field label="Volume (ml)" value={f.volume_ml} onChangeText={(v) => setF({ ...f, volume_ml: v })} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="Berat kosong (g)" value={f.empty_weight_g} onChangeText={(v) => setF({ ...f, empty_weight_g: v })} keyboardType="decimal-pad" /></View>
        </View>
        {err ? <Banner tone="danger" icon="alert" text={err} /> : null}
        <Button title="Simpan produk" onPress={create} />
      </Card>
    </Screen>
  );
}
