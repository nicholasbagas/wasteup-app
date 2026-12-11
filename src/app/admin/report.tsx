import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Card, Row, Screen, SectionTitle, SkeletonList, Stat, TopBar } from '@/components/ui';
import { fmtDec, fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { ImpactReport } from '@/lib/types';
import { colors, font, space } from '@/theme';

/**
 * Laporan dampak bulanan untuk admin / pemerintah daerah. Indikatornya mengikuti Saran no. 1 makalah
 * WasteUp: persentase pengguna yang rutin memilah, setoran per pengguna per bulan, pengguna yang kembali
 * menyetor setelah menukar poin pertama, dan berat sampah yang tidak jadi ke TPA. Hanya angka agregat.
 */
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function nowWib() {
  const w = new Date(Date.now() + 7 * 3600 * 1000);
  return { y: w.getUTCFullYear(), m: w.getUTCMonth() };
}
const pct = (a: number, b: number) => (b > 0 ? `${fmtDec((a / b) * 100)}%` : '–');

export default function AdminReport() {
  const [ym, setYm] = useState(nowWib);
  const [r, setR] = useState<ImpactReport | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const cur = nowWib();
  const isCurrent = ym.y === cur.y && ym.m === cur.m;

  const load = useCallback(async () => {
    setErr(null);
    const p = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}-01`;
    const { data, error } = await supabase.rpc('admin_impact_report', { p_month: p });
    if (error) setErr(error.message); else setR(data as ImpactReport);
  }, [ym]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const shift = (d: number) => {
    setR(null);
    setYm(({ y, m }) => { const t = y * 12 + m + d; return { y: Math.floor(t / 12), m: t % 12 }; });
  };
  const totalKg = r ? Number(r.machine_weight_kg) + Number(r.pickup_kg) : 0;

  return (
    <Screen onRefresh={load}>
      <TopBar title="Laporan dampak" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md }}>
        <Pressable onPress={() => shift(-1)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" style={{ padding: 8 }}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={font.h3}>{MONTHS[ym.m]} {ym.y}{isCurrent ? ' (berjalan)' : ''}</Text>
        <Pressable onPress={() => !isCurrent && shift(1)} disabled={isCurrent} hitSlop={12} accessibilityRole="button" accessibilityLabel="Bulan berikutnya" style={{ padding: 8, opacity: isCurrent ? 0.3 : 1 }}>
          <Ionicons name="chevron-forward" size={22} color={colors.text} />
        </Pressable>
      </View>
      {err ? <Banner tone="danger" icon="alert" text={err} /> : null}
      {!r && !err ? <SkeletonList rows={4} /> : null}

      {r ? (
        <>
          <SectionTitle title="Partisipasi" />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Stat icon="people" label="Pengguna terdaftar" value={fmtInt(r.registered_users)} />
            <Stat icon="person" label="Aktif menyetor" value={fmtInt(r.active_users)} />
            <Stat icon="repeat" label="Rutin memilah" value={pct(r.regular_users, r.registered_users)} />
          </View>
          <Text style={[font.tiny, { marginTop: 6 }]}>
            Rutin = menyetor di minimal 2 minggu berbeda dalam bulan ini ({fmtInt(r.regular_users)} dari {fmtInt(r.registered_users)} pengguna terdaftar).
          </Text>

          <SectionTitle title="Setoran" />
          <Card style={{ paddingVertical: space.xs }}>
            <Row label="Botol diterima" value={fmtInt(r.bottles)} />
            <Row label="Kunjungan setor (struk/sesi)" value={fmtInt(r.visits)} />
            <Row label="Rata-rata kunjungan per pengguna aktif" value={r.avg_visits_per_active == null ? '–' : fmtDec(r.avg_visits_per_active)} />
            <Row label="Rata-rata botol per pengguna aktif" value={r.avg_bottles_per_active == null ? '–' : fmtDec(r.avg_bottles_per_active)} />
            <Row label="Botol tanpa akun (anonim)" value={fmtInt(r.anonymous_bottles)} />
          </Card>

          <SectionTitle title="Sampah terpilah (tidak ke TPA)" />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Stat icon="hardware-chip" label="Lewat mesin" value={`${fmtDec(r.machine_weight_kg)} kg`} />
            <Stat icon="car" label={`Penjemputan (${fmtInt(r.pickups_done)})`} value={`${fmtDec(r.pickup_kg)} kg`} />
            <Stat icon="leaf" label="Total" value={`${fmtDec(totalKg)} kg`} />
          </View>
          <Text style={[font.tiny, { marginTop: 6 }]}>Penjemputan dihitung dari berat yang sudah diverifikasi petugas (status READY).</Text>

          <SectionTitle title="Kembali setelah menukar poin" />
          <Card>
            <Text style={{ color: colors.gold, fontSize: 26, fontWeight: '800' }}>{pct(r.returned_after_redeem, r.redeemers)}</Text>
            <Text style={font.small}>
              {fmtInt(r.returned_after_redeem)} dari {fmtInt(r.redeemers)} pengguna yang pernah menukar poin kembali menyetor sesudah penukaran pertamanya (sampai akhir bulan ini).
            </Text>
          </Card>

          <Text style={[font.tiny, { marginTop: space.lg, lineHeight: 16 }]}>
            Indikator mengikuti saran uji coba di makalah penelitian WasteUp. Laporan ini hanya berisi angka gabungan, tanpa data per orang. Bulan dihitung menurut WIB.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}
