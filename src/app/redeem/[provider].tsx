import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { PillButton, ProviderTile } from '@/components/Brand';
import { Banner, Card, Field, Loading, Screen, SectionTitle, TopBar } from '@/components/ui';
import { fmtInt, fmtRp, maskTarget } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Reward } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, space } from '@/theme';

/**
 * Langkah 3–5 alur penukaran: pilih nominal → lihat rincian poin → konfirmasi.
 * Validasi di sini hanya untuk kenyamanan; server (redeem_reward) memeriksa ulang semuanya dan memotong poin secara atomik.
 */
export default function RedeemProvider() {
  const { provider, category } = useLocalSearchParams<{ provider: string; category: string }>();
  const profile = useAuth((s) => s.profile);
  const wallet = useWallet((s) => s.wallet);
  const [items, setItems] = useState<Reward[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [target, setTarget] = useState('');
  const [targetErr, setTargetErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('rewards').select('*').eq('provider', provider).eq('active_status', true).order('nominal_rp');
      const list = ((data as Reward[]) ?? []).filter((r) => !category || r.category === category);
      setItems(list);
      const bal = useWallet.getState().wallet?.balance ?? 0;
      const firstOk = list.find((r) => r.cost_points <= bal && (r.stock == null || r.stock > 0));
      setSel((firstOk ?? list[0])?.id ?? null);
      if (list[0]?.target_kind === 'email' && profile?.email) setTarget(profile.email);
    })();
  }, [provider, category]);

  const chosen = useMemo(() => items?.find((r) => r.id === sel) ?? null, [items, sel]);
  const balance = wallet?.balance ?? 0;
  const after = chosen ? balance - chosen.cost_points : balance;
  const enough = !!chosen && after >= 0;
  const soldOut = !!chosen && chosen.stock != null && chosen.stock <= 0;
  const isPhone = chosen?.target_kind === 'phone' || items?.[0]?.target_kind === 'phone';
  const isOther = (chosen?.category ?? items?.[0]?.category) === 'other';
  // Teks tujuan sesuai kategori: e-wallet / voucher / hadiah lain (pulsa ke nomor HP, bukti donasi ke email).
  const targetTitle = isPhone ? (isOther ? 'Nomor HP tujuan' : 'Nomor HP e-wallet') : (isOther ? 'Email untuk bukti' : 'Email penerima voucher');
  const targetLabel = isPhone ? (isOther ? `Nomor HP penerima ${provider}` : `Nomor HP yang terdaftar di ${provider}`) : (isOther ? 'Bukti dikirim ke email ini' : 'Kode voucher dikirim ke email ini');

  const checkTarget = () => {
    const t = target.trim();
    if (isPhone) {
      const n = t.replace(/[\s-]/g, '').replace(/^\+62/, '0').replace(/^62/, '0');
      if (!/^08[0-9]{8,11}$/.test(n)) { setTargetErr(isOther ? 'Masukkan nomor HP yang valid, contoh 081234567890.' : 'Masukkan nomor HP yang terdaftar di e-wallet, contoh 081234567890.'); return false; }
    } else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t)) { setTargetErr(isOther ? 'Masukkan email yang valid.' : 'Masukkan email yang valid untuk menerima kode voucher.'); return false; }
    setTargetErr(null);
    return true;
  };

  const submit = async () => {
    if (!chosen) return;
    setBusy(true); setErr(null);
    const { data, error } = await supabase.rpc('redeem_reward', { p_reward_id: chosen.id, p_target: target.trim() });
    setBusy(false);
    if (error) { setConfirm(false); return setErr('Tidak bisa terhubung ke server. Poin kamu tidak berubah. Coba lagi.'); }
    if (!data?.ok) { setConfirm(false); return setErr(data?.message ?? 'Penukaran gagal. Poin kamu tidak berubah.'); }
    setConfirm(false);
    useWallet.getState().load();
    router.replace({ pathname: '/redemption/[id]', params: { id: data.redemption_id, fresh: '1' } });
  };

  if (!items) return <Screen><TopBar title={provider ?? 'Reward'} /><Loading /></Screen>;
  const color = items[0]?.brand_color ?? colors.primary;

  return (
    <Screen>
      <TopBar title={provider ?? 'Reward'} />
      <ProviderTile provider={provider ?? ''} color={color} imageUrl={items[0]?.image_url} size="lg" nominal={chosen ? fmtRp(chosen.nominal_rp) : undefined} />
      {items[0]?.description ? <Text style={[font.small, { marginTop: space.md }]}>{items[0].description}</Text> : null}

      {err ? <View style={{ marginTop: space.md }}><Banner tone="danger" icon="alert-circle" text={err} /></View> : null}

      <SectionTitle title="Pilih nominal" />
      <View style={{ gap: space.sm }}>
        {items.map((r) => {
          const on = r.id === sel;
          const short = r.cost_points - balance;
          const out = r.stock != null && r.stock <= 0;
          return (
            <Pressable key={r.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setSel(r.id)}
              style={({ pressed }) => [{
                flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.lg, borderWidth: 1.5,
                borderColor: on ? colors.gold : colors.border, backgroundColor: on ? colors.goldBg : colors.card,
              }, pressed && { opacity: 0.85 }]}>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? colors.gold : colors.textFaint, alignItems: 'center', justifyContent: 'center' }}>
                {on ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.gold }} /> : null}
              </View>
              <View style={{ flex: 1, marginLeft: space.md }}>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{fmtRp(r.nominal_rp)}</Text>
                <Text style={font.tiny}>{out ? 'Stok habis' : short > 0 ? `Kurang ${fmtInt(short)} poin` : 'Poin cukup'}</Text>
              </View>
              <Text style={{ color: short > 0 || out ? colors.textMuted : colors.gold, fontWeight: '800', fontSize: 15 }}>{fmtInt(r.cost_points)} Poin</Text>
            </Pressable>
          );
        })}
      </View>

      <SectionTitle title={targetTitle} />
      <Field
        label={targetLabel}
        value={target} onChangeText={(t) => { setTarget(t); if (targetErr) setTargetErr(null); }}
        keyboardType={isPhone ? 'phone-pad' : 'email-address'} autoCapitalize="none" autoComplete={isPhone ? 'tel' : 'email'}
        placeholder={isPhone ? '081234567890' : 'nama@email.com'} error={targetErr}
      />

      <SectionTitle title="Rincian poin" />
      <Card>
        <Line label="Saldo poin kamu" value={`${fmtInt(balance)} Poin`} />
        <Line label="Poin dibutuhkan" value={chosen ? `−${fmtInt(chosen.cost_points)} Poin` : '-'} tone={colors.danger} />
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
        <Line label="Sisa saldo setelah tukar" value={enough ? `${fmtInt(after)} Poin` : '-'} bold tone={enough ? colors.gold : colors.textMuted} />
        {chosen && !enough ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
            <Ionicons name="alert-circle" size={16} color={colors.warning} />
            <Text style={{ color: colors.warning, fontSize: 13, marginLeft: 6, flex: 1 }}>Poin belum cukup. Kumpulkan {fmtInt(-after)} poin lagi dari setoran botol.</Text>
          </View>
        ) : null}
      </Card>

      <PillButton
        title={!chosen ? 'Pilih nominal' : soldOut ? 'Stok habis' : enough ? 'Tukar Sekarang' : 'Poin belum cukup'}
        tone="gold" trailing={false} height={56} style={{ marginTop: space.xl }}
        disabled={!chosen || !enough || soldOut}
        onPress={() => { if (checkTarget()) setConfirm(true); }}
      />
      <Text style={[font.tiny, { textAlign: 'center', marginTop: space.sm }]}>Penukaran diproses tim WasteUp. Konfirmasinya muncul di aplikasi ini (lonceng Beranda), bukan email. Bila gagal, poin dikembalikan penuh.</Text>

      <Modal visible={confirm} transparent animationType="slide" onRequestClose={() => { if (!busy) setConfirm(false); }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={() => !busy && setConfirm(false)} accessibilityLabel="Tutup" />
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: space.lg, width: '100%', maxWidth: 440, alignSelf: 'center' }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderHi, alignSelf: 'center', marginBottom: space.md }} />
            <Text style={[font.h3, { textAlign: 'center' }]} accessibilityRole="header">Konfirmasi penukaran</Text>
            {chosen ? (
              <View style={{ marginTop: space.lg }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <ProviderTile provider={chosen.provider} color={chosen.brand_color} size="sm" />
                  <View style={{ flex: 1 }}>
                    <Text style={[font.body, { fontWeight: '700' }]}>{chosen.title}</Text>
                    <Text style={font.tiny}>{isPhone ? 'Ke nomor' : 'Ke email'} {maskTarget(target.trim())}</Text>
                  </View>
                </View>
                <View style={{ marginTop: space.md, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md }}>
                  <Line label="Poin dipotong" value={`−${fmtInt(chosen.cost_points)} Poin`} tone={colors.danger} />
                  <Line label="Sisa saldo" value={`${fmtInt(after)} Poin`} tone={colors.gold} bold />
                </View>
                <Text style={[font.small, { marginTop: space.md }]}>Pastikan {isPhone ? 'nomor HP' : 'email'} sudah benar. Setelah diajukan, penukaran tidak bisa dibatalkan dari aplikasi.</Text>
              </View>
            ) : null}
            <PillButton title="Ya, Tukar Poin" tone="gold" trailing={false} height={54} style={{ marginTop: space.lg }} loading={busy} onPress={submit} />
            <Pressable onPress={() => setConfirm(false)} disabled={busy} accessibilityRole="button" style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 }}>
              <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Batal</Text>
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>
    </Screen>
  );
}

function Line({ label, value, tone, bold }: { label: string; value: string; tone?: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
      <Text style={[font.small, bold && { color: colors.text, fontWeight: '700' }]}>{label}</Text>
      <Text style={{ color: tone ?? colors.text, fontWeight: bold ? '800' : '700', fontSize: bold ? 16 : 14 }}>{value}</Text>
    </View>
  );
}
