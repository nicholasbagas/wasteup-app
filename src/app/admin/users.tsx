import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Button, Card, Field, Screen, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Profile, Wallet } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

export default function AdminUsers() {
  const [rows, setRows] = useState<(Profile & { wallet?: Wallet })[]>([]);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const load = useCallback(async () => {
    let query = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100);
    if (q.trim()) query = query.or(`full_name.ilike.%${q.trim()}%,username.ilike.%${q.trim()}%,email.ilike.%${q.trim()}%`);
    const { data: p } = await query;
    const ids = (p ?? []).map((x: any) => x.id);
    const { data: w } = ids.length ? await supabase.from('wallets').select('*').in('user_id', ids) : { data: [] as Wallet[] };
    const map = new Map((w as Wallet[]).map((x) => [x.user_id, x]));
    setRows(((p as Profile[]) ?? []).map((x) => ({ ...x, wallet: map.get(x.id) })));
  }, [q]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const adjust = async (uid: string) => {
    const n = Number(delta);
    if (!Number.isInteger(n) || n === 0) return Alert.alert('Jumlah tidak valid', 'Masukkan bilangan bulat, boleh negatif.');
    if (reason.trim().length < 10) return Alert.alert('Alasan wajib', 'Tulis alasan minimal 10 karakter. Alasan dicatat di log audit.');
    const { data, error } = await supabase.rpc('admin_adjust_points', { p_user: uid, p_delta: n, p_reason: reason.trim() });
    if (error) return Alert.alert('Gagal', error.message);
    Alert.alert('Tercatat', `Saldo baru: ${fmtInt((data as any).balance_after)} poin`);
    setDelta(''); setReason(''); setOpen(null); load();
  };

  return (
    <Screen>
      <TopBar title="Pengguna & poin" />
      <TextInput value={q} onChangeText={setQ} onSubmitEditing={load} placeholder="Cari nama, username, email…" returnKeyType="search"
        style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.border, marginBottom: space.md }} />
      {rows.map((u) => (
        <Card key={u.id} style={{ marginBottom: space.sm }} onPress={() => setOpen(open === u.id ? null : u.id)}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{u.full_name || '(tanpa nama)'} <Text style={font.tiny}>@{u.username ?? '-'}</Text></Text>
              <Text style={font.tiny}>{u.email} · bergabung {fmtDateTime(u.created_at)}</Text>
            </View>
            <Text style={{ fontWeight: '800', color: colors.primary }}>{fmtInt(u.wallet?.balance)} poin</Text>
          </View>
          {open === u.id ? (
            <View style={{ marginTop: space.md }}>
              <Text style={font.small}>{fmtInt(u.wallet?.total_bottles)} botol · masuk {fmtInt(u.wallet?.total_earned)} · keluar {fmtInt(u.wallet?.total_spent)}</Text>
              <Field label="Perubahan poin (+/−)" value={delta} onChangeText={setDelta} keyboardType="numbers-and-punctuation" placeholder="mis. 25 atau -10" />
              <Field label="Alasan (wajib, tercatat di audit)" value={reason} onChangeText={setReason} placeholder="mis. Koreksi botol tidak terbaca pada 9 Des" />
              <Button title="Terapkan penyesuaian" variant="dark" onPress={() => adjust(u.id)} />
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}
