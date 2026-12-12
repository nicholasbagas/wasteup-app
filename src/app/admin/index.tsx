import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Card, Screen, SectionTitle, Stat, TopBar } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { colors, font, space } from '@/theme';

const LINKS = [
  { href: '/admin/report', icon: 'stats-chart', label: 'Laporan dampak', desc: 'Partisipasi, setoran per pengguna, kg terpilah, retensi (agregat)' },
  { href: '/admin/machines', icon: 'hardware-chip', label: 'Mesin RVM', desc: 'Daftarkan mesin, status, kapasitas, secret HMAC' },
  { href: '/admin/deposits', icon: 'alert-circle', label: 'Transaksi & yang bermasalah', desc: 'Setoran ditandai, ditolak, semua transaksi' },
  { href: '/admin/redemptions', icon: 'gift', label: 'Penukaran poin', desc: 'Proses penukaran e-wallet, voucher & hadiah lain (selesai / tolak)' },
  { href: '/admin/pickups', icon: 'car', label: 'Penjemputan sampah', desc: 'Tugaskan petugas, verifikasi berat, tandai READY' },
  { href: '/admin/rewards', icon: 'pricetags', label: 'Katalog hadiah', desc: 'Aktifkan hadiah, harga poin, stok' },
  { href: '/admin/users', icon: 'people', label: 'Pengguna & poin', desc: 'Daftar pengguna, penyesuaian poin beralasan' },
  { href: '/admin/campaigns', icon: 'megaphone', label: 'Kampanye', desc: 'Pengali poin tanpa ubah firmware' },
  { href: '/admin/products', icon: 'barcode', label: 'Produk barcode', desc: 'Barcode, volume, berat kosong' },
  { href: '/admin/audit', icon: 'document-text', label: 'Log audit', desc: 'Semua tindakan administrator' },
] as const;

export default function AdminHome() {
  const [o, setO] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_overview');
    if (error) setErr(error.message); else setO(data);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen onRefresh={load}>
      <TopBar title="Dashboard Administrator" />
      {err ? <Banner tone="danger" icon="alert" text={err} /> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat icon="people" label="Pengguna" value={fmtInt(o?.users)} />
        <Stat icon="hardware-chip" label={`Mesin (${fmtInt(o?.machines_online)} online)`} value={fmtInt(o?.machines)} />
        <Stat icon="trash" label="Mesin penuh" value={fmtInt(o?.machines_full)} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <Stat icon="today" label="Transaksi hari ini" value={fmtInt(o?.deposits_today)} />
        <Stat icon="water" label="Botol diterima" value={fmtInt(o?.deposits_total)} />
        <Stat icon="flag" label="Ditandai" value={fmtInt(o?.flagged)} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
        <Stat icon="wallet" label="Poin beredar" value={fmtInt(o?.points_circulating)} />
        <Stat icon="trending-up" label="Poin diterbitkan" value={fmtInt(o?.points_issued)} />
      </View>
      <SectionTitle title="Kelola" />
      {LINKS.map((l) => (
        <Card key={l.href} onPress={() => router.push(l.href)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.sm, padding: space.md }}>
          <Ionicons name={l.icon} size={22} color={colors.primary} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <Text style={[font.body, { fontWeight: '700' }]}>{l.label}</Text>
            <Text style={font.tiny}>{l.desc}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </Card>
      ))}
    </Screen>
  );
}
