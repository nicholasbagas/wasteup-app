import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { PillButton } from '@/components/Brand';
import { GlowPulse, PopIn } from '@/components/Celebrate';
import { Banner, Card, Loading, Screen, TopBar } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { categoryLabel, fmtKg, PICKUP_GOLD, PICKUP_GREEN, PICKUP_STATUS, pickupSteps, slotLabel, SLA_TEXT, weightHint } from '@/lib/pickup';
import { supabase } from '@/lib/supabase';
import type { PickupRequest } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

/**
 * Screen 02 (WAITING FOR PICKUP) dan Screen 03 (READY) — satu layar, isinya mengikuti status dari server.
 * Status hanya berubah lewat petugas/admin di server; layar ini diperbarui realtime.
 */
export default function PickupStatus() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const [p, setP] = useState<PickupRequest | null>(null);
  const [missing, setMissing] = useState(false);
  const [detail, setDetail] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const isNew = fresh === '1';

  const load = useCallback(async () => {
    const { data } = await supabase.from('pickup_requests').select('*').eq('id', id).maybeSingle();
    if (data) setP(data as PickupRequest); else setMissing(true);
  }, [id]);
  useEffect(() => {
    load();
    const ch = supabase.channel(`pickup-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pickup_requests', filter: `id=eq.${id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);
  useEffect(() => { if (isNew) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, []);

  const cancel = async () => {
    if (!p) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('cancel_pickup_request', { p_id: p.id, p_reason: null });
    setBusy(false); setAskCancel(false);
    if (error) return setErr('Tidak bisa terhubung ke server. Permintaan belum dibatalkan.');
    if (!data?.ok) return setErr(data?.message ?? 'Permintaan tidak bisa dibatalkan.');
    load();
  };

  const back = () => (isNew ? router.replace('/home') : router.back());
  if (!p) return <Screen><TopBar title="Status Penjemputan" onBack={back} />{missing ? <Banner tone="danger" icon="alert-circle" text="Penjemputan tidak ditemukan." /> : <Loading />}</Screen>;

  const st = PICKUP_STATUS[p.status];
  const waiting = p.status === 'waiting' || p.status === 'assigned';
  const ready = p.status === 'ready';

  return (
    <Screen>
      <TopBar title="Status Penjemputan" onBack={back} />
      <Text selectable style={[font.small, { marginTop: -space.sm, marginBottom: space.md }]}>No. Permintaan: #{p.code}</Text>

      {/* Kartu status utama */}
      {ready ? (
        <View style={{ alignItems: 'center', marginTop: space.lg }}>
          <View style={{ width: '100%', borderRadius: radius.lg, borderWidth: 1.5, borderColor: PICKUP_GREEN, backgroundColor: '#0F3020', paddingTop: 48, paddingBottom: space.lg, paddingHorizontal: space.lg, alignItems: 'center', marginTop: 34 }}>
            <View style={{ backgroundColor: PICKUP_GREEN, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 3 }}>
              <Text style={{ color: '#05210F', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>READY</Text>
            </View>
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', marginTop: space.sm, textAlign: 'center' }} accessibilityRole="header">Sampah Berhasil Dijemput!</Text>
            <Text style={[font.small, { textAlign: 'center' }]}>Penjemputan selesai. Sampah siap diproses.</Text>
          </View>
          <View style={{ position: 'absolute', top: 0, width: 80, height: 80, alignItems: 'center', justifyContent: 'center' }}>
            <GlowPulse size={86} color={PICKUP_GREEN} />
            <PopIn>
              <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: PICKUP_GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.bg }}>
                <Ionicons name="checkmark" size={36} color="#fff" />
              </View>
            </PopIn>
          </View>
        </View>
      ) : (
        <Card style={{ alignItems: 'center', paddingVertical: space.lg, borderColor: p.status === 'cancelled' ? colors.danger : colors.borderHi }}>
          <Text style={{ color: colors.text, fontSize: 21, fontWeight: '800', textAlign: 'center' }} accessibilityRole="header">
            {p.status === 'cancelled' ? 'Penjemputan Dibatalkan' : isNew ? 'Permintaan Berhasil Dibuat!' : p.status === 'assigned' ? 'Petugas Sudah Ditugaskan' : 'Menunggu Penjemputan'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: st.color, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 8, marginTop: space.md }}>
            <Ionicons name={p.status === 'cancelled' ? 'close-circle-outline' : 'time-outline'} size={20} color={p.status === 'cancelled' ? '#fff' : '#2A1C02'} />
            <Text style={{ color: p.status === 'cancelled' ? '#fff' : '#2A1C02', fontWeight: '800', fontSize: 17, marginLeft: 8, letterSpacing: 0.3 }}>{st.badge}</Text>
          </View>
          {waiting ? <Text style={[font.small, { marginTop: space.md }]}>Estimasi Penjemputan: <Text style={{ color: colors.text, fontWeight: '700' }}>{SLA_TEXT}</Text></Text> : null}
          {p.status === 'cancelled' ? (
            <Text style={[font.small, { marginTop: space.md, textAlign: 'center' }]}>
              {p.cancelled_by === 'admin' ? 'Dibatalkan tim WasteUp' : 'Kamu membatalkan permintaan ini'}{p.cancel_reason ? `: ${p.cancel_reason}` : '.'}
            </Text>
          ) : null}
        </Card>
      )}

      {waiting ? (
        <View style={{ flexDirection: 'row', marginTop: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: PICKUP_GOLD, backgroundColor: '#2E2610', padding: space.md }}>
          <Ionicons name="time-outline" size={20} color={PICKUP_GOLD} />
          <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20, marginLeft: space.sm, flex: 1 }}>
            {p.status === 'assigned' && p.officer_name ? `Petugas ${p.officer_name} akan menghubungi ${p.phone} sebelum penjemputan.` : 'Petugas akan menghubungi Anda sebelum penjemputan.'} Silakan siapkan sampah Anda di lokasi.
          </Text>
        </View>
      ) : null}

      {err ? <View style={{ marginTop: space.md }}><Banner tone="danger" icon="alert-circle" text={err} /></View> : null}

      {/* Ringkasan (Screen 03: data terverifikasi di atas pelacak) */}
      {ready ? <Summary p={p} /> : null}

      {/* Pelacak 01–04 */}
      <Card style={{ marginTop: space.md }}>
        {pickupSteps(p).map((s, i, arr) => {
          const tone = s.state === 'done' ? PICKUP_GREEN : s.state === 'active' ? PICKUP_GOLD : s.state === 'failed' ? colors.danger : colors.textFaint;
          return (
            <View key={s.label} style={{ flexDirection: 'row' }}>
              <View style={{ alignItems: 'center', width: 24 }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: s.state === 'todo' ? 'transparent' : tone, borderWidth: s.state === 'todo' ? 2 : 0, borderColor: colors.borderHi, marginTop: 1 }}>
                  {s.state === 'done' ? <Ionicons name="checkmark" size={13} color="#fff" /> : s.state === 'active' ? <Ionicons name="ellipsis-horizontal" size={12} color="#2A1C02" /> : s.state === 'failed' ? <Ionicons name="close" size={13} color="#fff" /> : null}
                </View>
                {i < arr.length - 1 ? <View style={{ width: 2, flex: 1, minHeight: 16, backgroundColor: s.state === 'done' ? PICKUP_GREEN : colors.border }} /> : null}
              </View>
              <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', marginLeft: space.sm, paddingBottom: i < arr.length - 1 ? space.md : 0 }}>
                <Text style={{ color: s.state === 'todo' ? colors.textMuted : s.state === 'active' ? PICKUP_GOLD : colors.text, fontWeight: s.state === 'active' ? '800' : '600', fontSize: 15, flex: 1 }}>
                  {String(i + 1).padStart(2, '0')}. {s.label}
                </Text>
                <Text style={{ color: s.state === 'todo' ? colors.textMuted : tone, fontSize: 13, fontWeight: '700', marginLeft: space.sm }}>{s.note}</Text>
              </View>
            </View>
          );
        })}
        {ready ? (
          <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, marginTop: space.md, paddingTop: space.md }}>
            <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
            <Text style={[font.small, { marginLeft: 6, flex: 1 }]}>Sampah Anda telah diverifikasi oleh petugas lapangan. Poin diberikan setelah penyortiran dan penilaian di fasilitas WasteUp.</Text>
          </View>
        ) : null}
      </Card>

      {!ready ? <Summary p={p} /> : null}

      {ready && detail ? (
        <Card style={{ marginTop: space.md }}>
          <Text style={[font.body, { fontWeight: '700', marginBottom: space.sm }]}>Bukti serah terima</Text>
          <Row k="Diajukan" v={fmtDateTime(p.created_at)} />
          <Row k="Petugas ditugaskan" v={fmtDateTime(p.assigned_at)} />
          <Row k="Dijemput & diverifikasi" v={fmtDateTime(p.picked_up_at)} />
          <Row k="Perkiraan awal" v={`${fmtKg(p.est_weight_kg)} · ${categoryLabel(p.category)}`} />
          <Row k="Hasil timbang" v={`${fmtKg(p.verified_weight_kg)} · ${categoryLabel(p.verified_category ?? p.category)}`} />
          <Row k="Kontak" v={p.phone} />
          {p.officer_note ? <Text style={[font.small, { marginTop: space.sm }]}>Catatan petugas: {p.officer_note}</Text> : null}
        </Card>
      ) : null}

      {/* Aksi */}
      <View style={{ marginTop: space.xl, gap: space.sm }}>
        {ready ? <PillButton title={detail ? 'Sembunyikan Detail' : 'Lihat Detail Pickup'} trailing={false} height={52} onPress={() => setDetail(!detail)} /> : null}
        {waiting ? <PillButton title="Hubungi Bantuan" tone="outline" height={50} onPress={() => router.push('/help')} /> : null}
        <PillButton title="Kembali ke Beranda" tone="outline" height={50} onPress={() => router.replace('/home')} />
        {p.status === 'waiting' ? (
          askCancel ? (
            <Card style={{ borderColor: colors.danger }}>
              <Text style={[font.body, { fontWeight: '700' }]}>Batalkan permintaan #{p.code}?</Text>
              <Text style={font.small}>Kamu bisa mengajukan lagi kapan saja.</Text>
              <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                <PillButton title="Ya, Batalkan" tone="outline" height={46} style={{ flex: 1 }} loading={busy} onPress={cancel} />
                <PillButton title="Tidak" trailing={false} height={46} style={{ flex: 1 }} disabled={busy} onPress={() => setAskCancel(false)} />
              </View>
            </Card>
          ) : (
            <PillButton title="Batalkan Permintaan" tone="outline" height={46} onPress={() => setAskCancel(true)} style={{ opacity: 0.85 }} />
          )
        ) : null}
      </View>
    </Screen>
  );
}

function Summary({ p }: { p: PickupRequest }) {
  const ready = p.status === 'ready';
  return (
    <Card style={{ marginTop: space.md }}>
      {ready ? (
        <>
          <Row k="ID Transaksi" v={`#${p.code}`} />
          <Row k="Kategori" v={categoryLabel(p.verified_category ?? p.category)} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 }}>
            <Text style={font.small}>Berat Terverifikasi</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{fmtKg(p.verified_weight_kg)}</Text>
              <View style={{ borderWidth: 1, borderColor: PICKUP_GREEN, borderRadius: 6, paddingHorizontal: 6, marginLeft: 6 }}>
                <Text style={{ color: PICKUP_GREEN, fontSize: 11, fontWeight: '800' }}>READY</Text>
              </View>
            </View>
          </View>
          <Row k="Waktu" v={fmtDateTime(p.picked_up_at)} />
          <Row k="Petugas" v={p.officer_name ?? '-'} />
          <Row k="Lokasi" v={p.address} />
        </>
      ) : (
        <>
          <Text style={[font.body, { fontWeight: '700', marginBottom: space.xs }]}>Ringkasan Penjemputan</Text>
          <Row k="Kategori" v={categoryLabel(p.category)} />
          <Row k="Estimasi" v={weightHint(p.category, Number(p.est_weight_kg))} />
          <Row k="Tanggal" v={fmtDateTime(p.created_at)} />
          <Row k="Waktu" v={slotLabel(p.time_slot)} />
          <Row k="Lokasi" v={p.address + (p.address_note ? ` (${p.address_note})` : '')} />
          <Row k="Kontak" v={p.phone} />
          {p.officer_name ? <Row k="Petugas" v={p.officer_name} /> : null}
        </>
      )}
    </Card>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, gap: space.md }}>
      <Text style={font.small}>{k}</Text>
      <Text selectable style={{ color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{v}</Text>
    </View>
  );
}
