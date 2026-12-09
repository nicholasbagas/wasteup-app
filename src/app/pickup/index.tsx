import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Text } from '@/components/AppText';
import { PillButton } from '@/components/Brand';
import { PickupArt } from '@/components/PickupArt';
import { Banner, Card, Screen, TopBar } from '@/components/ui';
import {
  isValidPhone, MAX_ACTIVE_PICKUPS, normalizePhone, PICKUP_CATEGORIES, PICKUP_GREEN, SLA_TEXT, TIME_SLOTS, weightHint,
  WEIGHT_MAX_KG, WEIGHT_MIN_KG,
} from '@/lib/pickup';
import { supabase } from '@/lib/supabase';
import type { PickupCategory, PickupRequest } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

/**
 * Screen 01 — Ajukan Penjemputan. Validasi di sini hanya untuk kenyamanan;
 * server (create_pickup_request) memeriksa ulang semuanya dan menerbitkan ID #WP-….
 */
export default function RequestPickup() {
  const [category, setCategory] = useState<PickupCategory>('plastic_bottle');
  const [kg, setKg] = useState(8);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [slot, setSlot] = useState<'morning' | 'afternoon'>('morning');
  const [editAddr, setEditAddr] = useState(true);
  const [active, setActive] = useState<PickupRequest[]>([]);
  const [errs, setErrs] = useState<{ address?: string; phone?: string }>({});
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

  const step = (d: number) => setKg((k) => Math.min(WEIGHT_MAX_KG, Math.max(WEIGHT_MIN_KG, k + d)));
  const full = active.length >= MAX_ACTIVE_PICKUPS;

  const submit = async () => {
    const e: typeof errs = {};
    if (address.trim().length < 10) e.address = 'Tulis alamat lengkap: jalan, nomor, kelurahan, kota.';
    if (!isValidPhone(phone)) e.phone = 'Masukkan nomor HP aktif, contoh 081234567890.';
    setErrs(e);
    if (e.address) setEditAddr(true);
    if (e.address || e.phone) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('create_pickup_request', {
      p_category: category, p_est_weight_kg: kg, p_address: address.trim(), p_phone: normalizePhone(phone),
      p_time_slot: slot, p_address_note: note.trim() || null,
    });
    setBusy(false);
    if (error) return setErr('Tidak bisa terhubung ke server. Permintaan belum terkirim, coba lagi.');
    if (!data?.ok) return setErr(data?.message ?? 'Permintaan gagal dibuat.');
    router.replace({ pathname: '/pickup/[id]', params: { id: data.pickup_id, fresh: '1' } });
  };

  return (
    <Screen padded={false}>
      <View style={{ paddingHorizontal: space.lg }}>
        <TopBar title="Waste Pickup" right={
          <Pressable onPress={() => router.push('/pickups')} accessibilityRole="button" accessibilityLabel="Riwayat penjemputan" hitSlop={10}
            style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40 }}>
            <Ionicons name="time-outline" size={18} color={colors.secondary} />
            <Text style={{ color: colors.secondary, fontWeight: '700', fontSize: 13, marginLeft: 4 }}>Riwayat</Text>
          </Pressable>
        } />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: -space.sm, marginBottom: space.md }}>
          <View style={{ backgroundColor: colors.mint, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ color: PICKUP_GREEN, fontSize: 12, fontWeight: '700' }}>Layanan Penjemputan</Text>
          </View>
          <Text style={[font.small, { flex: 1 }]}>Kami bantu jemput sampah daur ulangmu.</Text>
        </View>
      </View>

      <View style={{ alignItems: 'center', backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border }}>
        <PickupArt width={Math.min(420, 360)} />
      </View>

      <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg }}>
        {active.length ? (
          <Card onPress={() => router.push({ pathname: '/pickup/[id]', params: { id: active[0].id } })}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#2E2610', borderColor: '#D4A437', marginBottom: space.lg }}>
            <Ionicons name="time" size={22} color="#D4A437" />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{active.length} penjemputan sedang berjalan</Text>
              <Text style={font.tiny}>#{active[0].code} · ketuk untuk melihat status{full ? ` · maks. ${MAX_ACTIVE_PICKUPS} sekaligus` : ''}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        ) : null}

        <Label text="Kategori Sampah" />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {PICKUP_CATEGORIES.map((c) => {
            const on = c.k === category;
            return (
              <Pressable key={c.k} onPress={() => setCategory(c.k)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={({ pressed }) => [{
                  flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 64, padding: space.md, borderRadius: radius.md, borderWidth: 1.5,
                  borderColor: on ? PICKUP_GREEN : colors.border, backgroundColor: on ? colors.mint : colors.card,
                }, pressed && { opacity: 0.85 }]}>
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: on ? '#1B5A39' : colors.cardHi, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={c.icon} size={19} color={c.k === 'paper' ? '#E0B27A' : '#9FD3F2'} />
                </View>
                <Text style={{ flex: 1, color: colors.text, fontWeight: '700', fontSize: 14, marginLeft: space.sm }}>{c.label}</Text>
                {on ? <Ionicons name="checkmark-circle" size={20} color={PICKUP_GREEN} /> : null}
              </Pressable>
            );
          })}
        </View>

        <Label text="Perkiraan Berat / Jumlah" />
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderHi, padding: 6 }}>
          <StepBtn icon="remove" onPress={() => step(-1)} disabled={kg <= WEIGHT_MIN_KG} label="Kurangi 1 kg" />
          <Text style={{ flex: 1, textAlign: 'center', color: colors.text, fontSize: 18, fontWeight: '800' }} accessibilityLiveRegion="polite">{weightHint(category, kg)}</Text>
          <StepBtn icon="add" onPress={() => step(1)} disabled={kg >= WEIGHT_MAX_KG} label="Tambah 1 kg" />
        </View>
        <Text style={[font.tiny, { marginTop: 6 }]}>Perkiraan saja. Berat final ditimbang petugas saat penjemputan.</Text>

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
      </View>
    </Screen>
  );
}

function Label({ text }: { text: string }) {
  return <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, marginTop: space.lg, marginBottom: space.sm }}>{text}</Text>;
}

function StepBtn({ icon, onPress, disabled, label }: { icon: 'add' | 'remove'; onPress: () => void; disabled?: boolean; label: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardHi, borderWidth: 1, borderColor: colors.borderHi },
        disabled && { opacity: 0.4 }, pressed && { backgroundColor: colors.mint }]}>
      <Ionicons name={icon} size={22} color={PICKUP_GREEN} />
    </Pressable>
  );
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
