import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/AppText';
import { FilterChip } from '@/components/Brand';
import { Banner, Button, Card, Empty, Field, Screen, TopBar } from '@/components/ui';
import { fmtDateTime } from '@/lib/format';
import { fmtKg, PICKUP_MIN_BOTTLES, PICKUP_STATUS, slotLabel } from '@/lib/pickup';
import { supabase } from '@/lib/supabase';
import type { PickupRequest, PickupStatus } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

const FILTERS: { k: PickupStatus; label: string }[] = [
  { k: 'waiting', label: 'Menunggu' }, { k: 'assigned', label: 'Ditugaskan' }, { k: 'ready', label: 'READY' }, { k: 'cancelled', label: 'Dibatalkan' },
];

/**
 * Admin/petugas memproses penjemputan: tugaskan petugas → setelah ditimbang di lokasi, isi berat & kategori hasil verifikasi → READY.
 * Semua perubahan lewat fungsi server (dicek is_admin()) dan tercatat di log audit. READY tidak menambah poin.
 */
export default function AdminPickups() {
  const [f, setF] = useState<PickupStatus>('waiting');
  const [rows, setRows] = useState<PickupRequest[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [officer, setOfficer] = useState('');
  const [weight, setWeight] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (k: PickupStatus = f) => {
    const { data } = await supabase.from('pickup_requests').select('*').eq('status', k).order('created_at', { ascending: k === 'waiting' || k === 'assigned' }).limit(200);
    setRows((data as PickupRequest[]) ?? []);
  }, [f]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openRow = (p: PickupRequest) => {
    setOpen(open === p.id ? null : p.id);
    setOfficer(p.officer_name ?? ''); setWeight(''); setNote(''); setReason('');
  };
  const run = async (fn: string, args: Record<string, unknown>) => {
    setBusy(true);
    const { data, error } = await supabase.rpc(fn, args);
    setBusy(false);
    if (error || !data?.ok) return Alert.alert('Gagal', error?.message ?? data?.message ?? 'Tidak bisa memproses.');
    setOpen(null); load();
  };
  const kg = Number(weight.replace(',', '.'));

  return (
    <Screen>
      <TopBar title="Penjemputan sampah" />
      <Banner tone="info" icon="information-circle" text="Tugaskan petugas, minta petugas menelepon pengguna sebelum datang, lalu isi berat hasil timbang di lokasi untuk menandai READY. Poin tidak otomatis bertambah: beri poin setelah penyortiran lewat Pengguna & poin." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.md, flexGrow: 0 }}>
        {FILTERS.map((x) => <FilterChip key={x.k} label={x.label} on={f === x.k} onPress={() => { setF(x.k); setOpen(null); load(x.k); }} />)}
      </ScrollView>
      {rows.length === 0 ? <Empty icon="checkmark-done-outline" title="Tidak ada data" text="Tidak ada penjemputan dengan status ini." /> : null}
      {rows.map((p) => {
        const st = PICKUP_STATUS[p.status];
        const actionable = p.status === 'waiting' || p.status === 'assigned';
        return (
          <Card key={p.id} style={{ marginBottom: space.sm }} onPress={actionable ? () => openRow(p) : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
              <View style={{ flex: 1 }}>
                <Text selectable style={[font.body, { fontWeight: '700' }]}>#{p.code}</Text>
                <Text style={font.tiny}>{fmtDateTime(p.created_at)} · {slotLabel(p.time_slot)}</Text>
                <Text style={{ color: colors.text, fontSize: 13, marginTop: 4 }}>Botol plastik · {p.verified_weight_kg ? `timbang ${fmtKg(p.verified_weight_kg)}` : 'belum ditimbang'}</Text>
                <Text selectable style={{ color: colors.text, fontSize: 13 }}>{p.address}{p.address_note ? ` (${p.address_note})` : ''}</Text>
                <Text selectable style={{ color: colors.text, fontSize: 13 }}>HP {p.phone}{p.officer_name ? ` · Petugas ${p.officer_name}` : ''}</Text>
                {p.cancel_reason ? <Text style={font.tiny}>Alasan batal: {p.cancel_reason}</Text> : null}
              </View>
              <View style={{ backgroundColor: st.bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
                <Text style={{ color: st.color, fontSize: 11, fontWeight: '800' }}>{p.status === 'ready' ? 'READY' : st.label}</Text>
              </View>
            </View>
            {open === p.id ? (
              <View style={{ marginTop: space.md }}>
                <Field label="Nama petugas" value={officer} onChangeText={setOfficer} placeholder="mis. Andi Saputra" />
                {p.status === 'waiting' || officer.trim() !== (p.officer_name ?? '') ? (
                  <Button title={p.status === 'waiting' ? 'Tugaskan Petugas' : 'Ganti Petugas'} icon="person" onPress={() => run('admin_assign_pickup', { p_id: p.id, p_officer: officer })}
                    loading={busy} disabled={officer.trim().length < 3} />
                ) : null}
                {p.status === 'assigned' ? (
                  <View style={{ marginTop: space.md }}>
                    <Text style={[font.small, { marginBottom: space.sm }]}>Verifikasi lapangan: pastikan isinya botol plastik, timbang di lokasi, lalu isi beratnya.</Text>
                    <Field label="Berat hasil timbang (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="8,4" />
                    <Field label="Catatan petugas (opsional)" value={note} onChangeText={setNote} placeholder="mis. botol bersih, sudah dipilah" />
                    <Button title="Tandai READY" icon="checkmark-done" onPress={() => run('admin_complete_pickup', { p_id: p.id, p_weight_kg: kg, p_note: note })}
                      loading={busy} disabled={!(kg > 0 && kg <= 500)} />
                  </View>
                ) : null}
                <View style={{ height: space.lg }} />
                <Pressable onPress={() => setReason(`Botol kurang dari ${PICKUP_MIN_BOTTLES} saat dijemput`)} accessibilityRole="button"
                  style={{ alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.borderHi, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: space.sm }}>
                  <Text style={font.small}>Isi alasan: botol kurang dari {PICKUP_MIN_BOTTLES}</Text>
                </Pressable>
                <Field label="Alasan pembatalan (wajib ≥10 karakter)" value={reason} onChangeText={setReason} placeholder="mis. alamat di luar area layanan" />
                <Button title="Batalkan Penjemputan" icon="close" variant="danger" onPress={() => run('admin_cancel_pickup', { p_id: p.id, p_reason: reason })}
                  disabled={busy || reason.trim().length < 10} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
