import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Text } from '@/components/AppText';
import { ProviderTile } from '@/components/Brand';
import { Banner, Button, Card, Field, Screen, SectionTitle, TopBar } from '@/components/ui';
import { fmtInt, fmtRp } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Reward } from '@/lib/types';
import { colors, font, space } from '@/theme';

/** Admin mengatur katalog hadiah: aktif/nonaktif, harga poin, stok. Setiap perubahan masuk log audit (trigger server). */
export default function AdminRewards() {
  const [list, setList] = useState<Reward[]>([]);
  const [edit, setEdit] = useState<string | null>(null);
  const [cost, setCost] = useState('');
  const [stock, setStock] = useState('');
  const [logo, setLogo] = useState('');
  const load = useCallback(async () => {
    const { data } = await supabase.from('rewards').select('*').order('category').order('sort_order').order('nominal_rp');
    setList((data as Reward[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async (r: Reward, patch: Partial<Reward>) => {
    const { error } = await supabase.from('rewards').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', r.id);
    if (error) Alert.alert('Gagal', error.message); else { setEdit(null); load(); }
  };
  const saveEdit = (r: Reward) => {
    const c = Number(cost.replace(/\D/g, ''));
    if (!(c > 0)) return Alert.alert('Harga poin tidak valid');
    const st = stock.trim() === '' ? null : Number(stock.replace(/\D/g, ''));
    const url = logo.trim();
    if (url && !/^https:\/\/\S+$/i.test(url)) return Alert.alert('URL logo harus diawali https://');
    save(r, { cost_points: c, stock: st });
    // Logo mitra berlaku untuk semua nominal penyedia yang sama (satu kotak di katalog Reward).
    if (url !== (r.image_url ?? '')) {
      supabase.from('rewards').update({ image_url: url || null, updated_at: new Date().toISOString() })
        .eq('provider', r.provider).eq('category', r.category)
        .then(({ error }) => { if (error) Alert.alert('Logo gagal disimpan', error.message); else load(); });
    }
  };

  const groups: [string, Reward[]][] = [['E-Wallet', list.filter((r) => r.category === 'ewallet')], ['Voucher belanja', list.filter((r) => r.category === 'voucher')], ['Hadiah lain', list.filter((r) => r.category === 'other')]];
  return (
    <Screen>
      <TopBar title="Katalog hadiah" />
      <Banner tone="warning" icon="cash-outline" text="Harga poin menentukan biaya nyata WasteUp. Pastikan anggaran & kerja sama mitra siap sebelum mengaktifkan hadiah. Stok kosong = tidak dibatasi." />
      {groups.map(([title, items]) => (
        <View key={title}>
          <SectionTitle title={title} />
          {items.map((r) => (
            <Card key={r.id} style={{ marginBottom: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <ProviderTile provider={r.provider} color={r.brand_color} imageUrl={r.image_url} size="sm" />
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { fontWeight: '700' }]}>{r.title}</Text>
                  <Text style={font.tiny}>{fmtRp(r.nominal_rp)} · {fmtInt(r.cost_points)} poin · stok {r.stock == null ? '∞' : fmtInt(r.stock)}</Text>
                </View>
                <Switch value={r.active_status} onValueChange={(v) => save(r, { active_status: v })} trackColor={{ true: colors.secondary }} />
              </View>
              {edit === r.id ? (
                <View style={{ marginTop: space.md }}>
                  <Field label="Harga (poin)" value={cost} onChangeText={setCost} keyboardType="number-pad" />
                  <Field label="Stok (kosongkan = tidak dibatasi)" value={stock} onChangeText={setStock} keyboardType="number-pad" />
                  <Field label={`Logo mitra ${r.provider} (URL https, opsional)`} value={logo} onChangeText={setLogo} autoCapitalize="none" keyboardType="url" placeholder="https://…/logo.png" />
                  <Text style={[font.tiny, { marginTop: -4, marginBottom: space.sm }]}>Pakai logo hanya dengan izin tertulis pemilik merek. Kosongkan untuk kembali ke kotak warna + nama.</Text>
                  <Button title="Simpan" icon="save-outline" onPress={() => saveEdit(r)} />
                </View>
              ) : (
                <Button title="Ubah harga / stok / logo" variant="ghost" onPress={() => { setEdit(r.id); setCost(String(r.cost_points)); setStock(r.stock == null ? '' : String(r.stock)); setLogo(r.image_url ?? ''); }} style={{ marginTop: space.sm }} />
              )}
            </Card>
          ))}
        </View>
      ))}
    </Screen>
  );
}
