import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Bottle, PillButton } from '@/components/Brand';
import { PickupArt } from '@/components/PickupArt';
import { Banner, Card, Screen } from '@/components/ui';
import {
  isValidPhone, MAX_ACTIVE_PICKUPS, PICKUP_MIN_BOTTLES, normalizePhone, PICKUP_GOLD, PICKUP_GREEN, PICKUP_ITEM, SLA_TEXT, TIME_SLOTS,
} from '@/lib/pickup';
import { supabase } from '@/lib/supabase';
import type { PickupRequest } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

/**
 * Tab "Pickup" — Screen 01 Ajukan Penjemputan (khusus botol plastik PET/HDPE, sesuai ketentuan WasteUp).
 * Tidak ada perkiraan berat/jumlah: pengguna mengajukan saat sudah ada minimal PICKUP_MIN_BOTTLES botol, dan berat yang tercatat
 * hanya hasil timbang petugas saat diambil.
 * Validasi di sini hanya untuk kenyamanan; server (create_pickup_request) memeriksa ulang semuanya dan menerbitkan ID #WP-….
 */
export default function PickupTab() {
  const { width: winW } = useWindowDimensions();
  // Lebar ilustrasi mengikuti layar (maks. 480) supaya tidak terpotong di HP kecil.
  const artW = Math.min(480, winW);
  const [isFull, setIsFull] = useState(false);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [slot, setSlot] = useState<'morning' | 'afternoon'>('morning');
  const [editAddr, setEditAddr] = useState(true);
  const [active, setActive] = useState<PickupRequest[]>([]);
  const [errs, setErrs] = useState<{ full?: string; address?: string; phone?: string }>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Isi otomatis alamat & nomor dari pengajuan terakhir; tampilkan penjemputan yang masih berjalan.
  useFocusEffect(useCallback(() => {
    (async () => {
      const { data } = await supabase.from('pickup_requests').select('*').order('created_at', { ascending: false }).limit(20);
      const rows = (data as PickupRequest[]) ?? [];
      setActive(rows.filter((r) => r.status === 'waiting' || r.status === 'assigned'));
      const last = rows[0];
      if (last) {
        setAddress((a) => a || last.address);
        setNote((n) => n || (last.address_note ?? ''));
        setPhone((p) => p || last.phone);
        setEditAddr(false);
      }
    })();
  }, []));

  const full = active.length >= MAX_ACTIVE_PICKUPS;

  const submit = async () => {
    const e: typeof errs = {};
    if (!isFull) e.full = `Ajukan penjemputan saat botolmu sudah minimal ${PICKUP_MIN_BOTTLES} botol.`;
    if (address.trim().length < 10) e.address = 'Tulis alamat lengkap: jalan, nomor, kelurahan, kota.';
    if (!isValidPhone(phone)) e.phone = 'Masukkan nomor HP aktif, contoh 081234567890.';
    setErrs(e);
    if (e.address) setEditAddr(true);
    if (e.full || e.address || e.phone) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('create_pickup_request', {
      p_address: address.trim(), p_phone: normalizePhone(phone),
      p_time_slot: slot, p_address_note: note.trim() || null,
    });
    setBusy(false);
    if (error) return setErr('Tidak bisa terhubung ke server. Permintaan belum terkirim, coba lagi.');
    if (!data?.ok) return setErr(data?.message ?? 'Permintaan gagal dibuat.');
    // Permintaan berikutnya harus dicentang ulang (botol baru harus terkumpul lagi).
    setIsFull(false); setNote('');
    // push (bukan replace) agar tab tetap hidup; tombol kembali membawa pengguna ke tab Pickup.
    router.push({ pathname: '/pickup/[id]', params: { id: data.pickup_id, fresh: '1' } });
  };

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
          <View style={{ width: 84 }} />
          <Text style={[font.h2, { flex: 1, textAlign: 'center' }]} accessibilityRole="header">Waste Pickup</Text>
          <Pressable onPress={() => router.push('/pickups')} accessibilityRole="button" accessibilityLabel="Riwayat penjemputan" hitSlop={10}
            style={{ width: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', minHeight: 44 }}>
            <Ionicons name="time-outline" size={18} color={colors.secondary} />
            <Text style={{ color: colors.secondary, fontWeight: '700', fontSize: 13, marginLeft: 4 }}>Riwayat</Text>
          </Pressable>
        </View>
        <Text style={[font.small, { textAlign: 'center', marginTop: 2, marginBottom: space.md }]}>Banyak botol plastik? Petugas WasteUp menjemput ke alamatmu.</Text>
      </View>

      <View style={{ alignItems: 'center', backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
        <PickupArt width={artW} />
      </View>

      <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg }}>
        {active.length ? (
          <Card onPress={() => router.push({ pathname: '/pickup/[id]', params: { id: active[0].id } })}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2E2610', borderColor: PICKUP_GOLD, marginBottom: space.lg }}>
            <Ionicons name="time" size={22} color={PICKUP_GOLD} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{active.length} penjemputan sedang berjalan</Text>
              <Text style={font.tiny}>#{active[0].code} · ketuk untuk melihat status{full ? ` · maks. ${MAX_ACTIVE_PICKUPS} sekaligus` : ''}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        ) : null}

        <Label text="Jenis Sampah" />
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: PICKUP_GREEN, backgroundColor: colors.mint }}
          accessible accessibilityLabel={`Jenis sampah: ${PICKUP_ITEM}. Hanya botol plastik yang dijemput.`}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#1B5A39', alignItems: 'center', justifyContent: 'center' }}>
            <Bottle height={26} />
          </View>
          <View style={{ flex: 1, marginLeft: space.md }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{PICKUP_ITEM}</Text>
            <Text style={font.tiny}>Hanya botol plastik yang dijemput, sesuai ketentuan WasteUp.</Text>
          </View>
          <Ionicons name="checkmark-circle" size={22} color={PICKUP_GREEN} />
        </View>

        <Label text="Siap Dijemput?" />
        <Pressable onPress={() => { setIsFull(!isFull); if (errs.full) setErrs({ ...errs, full: undefined }); }}
          accessibilityRole="checkbox" accessibilityState={{ checked: isFull }}
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1.5, borderColor: errs.full ? colors.danger : isFull ? PICKUP_GREEN : colors.borderHi, padding: space.md }}>
          <Ionicons name={isFull ? 'checkbox' : 'square-outline'} size={24} color={isFull ? PICKUP_GREEN : colors.textMuted} />
          <Text style={{ flex: 1, marginLeft: space.md, color: colors.text, fontWeight: '600', fontSize: 15 }}>Sudah terkumpul minimal {PICKUP_MIN_BOTTLES} botol, semuanya sudah dikosongkan</Text>
        </Pressable>
        {errs.full ? <Text style={{ color: colors.danger, fontSize: 13, marginTop: 4 }}>{errs.full}</Text> : null}
        <Text style={[font.tiny, { marginTop: 6 }]}>Minimal {PICKUP_MIN_BOTTLES} botol per penjemputan. Petugas menghitung dan menimbang botolmu saat diambil, dan hanya hasil timbangan itu yang tercatat. Kalau kurang dari {PICKUP_MIN_BOTTLES} botol, penjemputan bisa dibatalkan.</Text>

        <Label text="Alamat Penjemputan" />
        {editAddr ? (
          <>
            <Input value={address} onChangeText={(t) => { setAddress(t); if (errs.address) setErrs({ ...errs, address: undefined }); }}
              placeholder="Jl. Kebon Jeruk No. 42, Kel. …, Kota …" multiline icon="location" error={errs.address} />
            <Input value={note} onChangeText={setNote} placeholder="Patokan (opsional), mis. pagar hijau dekat masjid" icon="flag-outline" style={{ marginTop: space.sm }} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderHi, padding: space.md }}>
            <Ionicons name="location" size={18} color={PICKUP_GREEN} />
            <View style={{ flex: 1, marginHorizontal: space.sm }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>{address}</Text>
              {note ? <Text style={font.tiny}>{note}</Text> : null}
            </View>
            <Pressable onPress={() => setEditAddr(true)} accessibilityRole="button" hitSlop={10}>
              <Text style={{ color: colors.gold, fontWeight: '700', fontSize: 13 }}>Ubah Alamat</Text>
            </Pressable>
          </View>
        )}

        <Label text="Nomor Kontak" />
        <Input value={phone} onChangeText={(t) => { setPhone(t); if (errs.phone) setErrs({ ...errs, phone: undefined }); }}
          placeholder="081234567890" keyboardType="phone-pad" icon="call" error={errs.phone} autoComplete="tel" />
        <Text style={[font.tiny, { marginTop: 6 }]}>Petugas akan menghubungi nomor ini sebelum datang.</Text>

        <Label text="Preferensi Waktu" />
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {TIME_SLOTS.map((s) => {
            const on = s.k === slot;
            return (
              <Pressable key={s.k} onPress={() => setSlot(s.k)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.md, borderWidth: 1.5, borderColor: on ? PICKUP_GREEN : colors.border, backgroundColor: on ? colors.mint : colors.card }}>
                <Text style={{ color: on ? colors.text : colors.textMuted, fontWeight: on ? '700' : '600', fontSize: 14 }}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {err ? <View style={{ marginTop: space.lg }}><Banner tone="danger" icon="alert-circle" text={err} /></View> : null}

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.xl }}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <Text style={[font.small, { marginLeft: 6, flex: 1 }]}>Estimasi penjemputan {SLA_TEXT}. Tidak ada pelacakan GPS; petugas menghubungimu dulu.</Text>
        </View>
        <PillButton title={full ? `Maks. ${MAX_ACTIVE_PICKUPS} penjemputan berjalan` : 'Ajukan Penjemputan'} trailing={false} height={56}
          style={{ marginTop: space.md }} loading={busy} disabled={full} onPress={submit} />
        <Text style={[font.tiny, { textAlign: 'center', marginTop: space.sm }]}>Poin tidak langsung masuk saat dijemput. Poin diberikan setelah sampah disortir dan dinilai di fasilitas WasteUp.</Text>
        {/* Ruang agar isi terakhir bisa digulir ke atas tombol Scan yang menonjol di menu bawah. */}
        <View style={{ height: 64 }} />
      </View>
    </Screen>
  );
}

function Label({ text }: { text: string }) {
  return <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, marginTop: space.lg, marginBottom: space.sm }}>{text}</Text>;
}

function Input({ icon, error, style, ...p }: React.ComponentProps<typeof TextInput> & { icon: React.ComponentProps<typeof Ionicons>['name']; error?: string }) {
  return (
    <View style={style}>
      <View style={{ flexDirection: 'row', alignItems: p.multiline ? 'flex-start' : 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: error ? colors.danger : colors.borderHi, paddingHorizontal: space.md }}>
        <Ionicons name={icon} size={18} color={PICKUP_GREEN} style={p.multiline ? { marginTop: 14 } : undefined} />
        <TextInput placeholderTextColor={colors.textFaint} {...p}
          style={{ flex: 1, color: colors.text, fontSize: 16, minHeight: 48, paddingVertical: 12, marginLeft: space.sm, textAlignVertical: p.multiline ? 'top' : 'center' }} />
      </View>
      {error ? <Text style={{ color: colors.danger, fontSize: 13, marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}
