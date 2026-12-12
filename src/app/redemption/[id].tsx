import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Text } from '@/components/AppText';
import { PillButton, ProviderTile, StatusBadge } from '@/components/Brand';
import { Confetti, CountUp, Floating, GiftBox, GlowPulse, PopIn, Rays, Sparkles } from '@/components/Celebrate';
import { Banner, Card, Loading, Screen, TopBar } from '@/components/ui';
import { UI_PREVIEW } from '@/lib/config';
import { fmtDateTime, fmtInt, fmtRp, maskTarget, REDEEM_STATUS } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Redemption } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

/** Langkah 6 alur penukaran: status transaksi penukaran (diperbarui realtime saat admin memproses). */
export default function RedemptionStatus() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const [r, setR] = useState<Redemption | null>(null);
  const isNew = fresh === '1';

  const load = useCallback(async () => {
    const { data } = await supabase.from('redemptions').select('*').eq('id', id).maybeSingle();
    if (data) setR(data as Redemption);
  }, [id]);
  useEffect(() => {
    load();
    const ch = supabase.channel(`redemption-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'redemptions', filter: `id=eq.${id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id]);
  useEffect(() => { if (isNew) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }, []);

  if (!r) return <Screen><TopBar title="Status penukaran" /><Loading /></Screen>;
  const s = r.reward_snapshot;
  const st = REDEEM_STATUS[r.status];
  const title = r.status === 'completed' ? 'Penukaran Selesai!' : r.status === 'rejected' ? 'Penukaran Ditolak' : isNew ? 'Penukaran Diajukan!' : 'Penukaran Diproses';
  const celebrate = (isNew && r.status === 'processing') || r.status === 'completed';

  return (
    <Screen>
      <TopBar title="Status penukaran" onBack={() => (isNew ? router.replace('/reward') : router.back())} />
      <View style={{ alignItems: 'center' }}>
        {isNew || r.status === 'completed' ? <Confetti count={isNew ? 44 : 24} bursts={isNew ? 2 : 1} /> : null}
        <View style={{ width: '100%', height: 200, alignItems: 'center', justifyContent: 'center' }}>
          {celebrate ? <Rays size={270} /> : null}
          <GlowPulse size={150} color={r.status === 'rejected' ? colors.danger : colors.gold} />
          {celebrate ? <Sparkles size={210} /> : null}
          <PopIn>
            {r.status === 'rejected' ? (
              <View style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: colors.dangerBg, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.danger }}>
                <Ionicons name="refresh" size={48} color={colors.danger} />
              </View>
            ) : <Floating><GiftBox size={150} /></Floating>}
          </PopIn>
        </View>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', textAlign: 'center' }} accessibilityRole="header">{title}</Text>
        {r.status === 'rejected' ? (
          <Text style={{ color: colors.secondary, fontSize: 22, fontWeight: '800', marginTop: 4 }}>+{fmtInt(r.points)} Poin dikembalikan</Text>
        ) : isNew ? (
          <CountUp to={r.points} prefix="−" suffix=" Poin" style={{ color: colors.gold, fontSize: 36, fontWeight: '800', marginTop: 2 }} />
        ) : (
          <Text style={{ color: colors.gold, fontSize: 30, fontWeight: '800', marginTop: 2 }}>−{fmtInt(r.points)} Poin</Text>
        )}
        <View style={{ marginTop: space.sm }}><StatusBadge label={st.label} tone={st.tone} /></View>
      </View>

      <Card style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <ProviderTile provider={s.provider} color={s.brand_color} size="sm" />
        <View style={{ flex: 1 }}>
          <Text style={[font.body, { fontWeight: '700' }]}>{s.title}</Text>
          <Text style={font.tiny}>{s.category === 'ewallet' ? 'Saldo e-wallet' : s.category === 'voucher' ? 'Voucher belanja' : 'Hadiah lain'} · {fmtRp(s.nominal_rp)}</Text>
        </View>
      </Card>

      {/* Linimasa status */}
      <Card style={{ marginTop: space.md }}>
        <Text style={[font.body, { fontWeight: '700', marginBottom: space.sm }]}>Status transaksi</Text>
        <Step done label="Penukaran diajukan" sub={`${fmtDateTime(r.created_at)} · ${fmtInt(r.points)} poin dipotong`} />
        <Step done={r.status !== 'processing'} active={r.status === 'processing'} label="Diproses tim WasteUp"
          sub={r.status === 'processing' ? `Sedang menyiapkan ${s.category === 'ewallet' ? 'pengiriman saldo' : s.category === 'voucher' ? 'kode voucher' : 'hadiahmu'}` : undefined} />
        {r.status === 'rejected' ? (
          <Step failed label="Ditolak · poin dikembalikan" sub={`${fmtDateTime(r.processed_at)}${r.admin_note ? ` · ${r.admin_note}` : ''}`} last />
        ) : (
          <Step done={r.status === 'completed'} label={s.category === 'ewallet' ? 'Saldo terkirim' : s.category === 'voucher' ? 'Voucher terkirim' : 'Hadiah terkirim'}
            sub={r.status === 'completed' ? `${fmtDateTime(r.processed_at)}${r.admin_note ? ` · ${r.admin_note}` : ''}` : 'Menunggu'} last />
        )}
      </Card>

      {r.status === 'processing' ? (
        <Card style={{ marginTop: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm }}>
            <Ionicons name="notifications-outline" size={20} color={colors.gold} />
            <Text style={[font.body, { fontWeight: '700', flex: 1 }]}>Konfirmasinya lewat mana?</Text>
          </View>
          <Hint icon="phone-portrait-outline" text="Lewat aplikasi WasteUp ini, bukan email atau SMS. Status di halaman ini berubah sendiri saat tim WasteUp selesai memproses." />
          <Hint icon="ellipse" dot text="Muncul titik merah di lonceng Beranda. Buka lonceng untuk melihat hasilnya di Notifikasi." />
          <Hint icon={s.category === 'voucher' ? 'ticket-outline' : 'wallet-outline'} text={
            s.category === 'ewallet' ? `Saldo ${s.provider} masuk langsung ke akun dengan nomor ${maskTarget(r.target)}. Cek juga riwayat di aplikasi ${s.provider}.`
              : s.category === 'voucher' ? 'Kode voucher akan tampil di halaman ini dan di Riwayat Penukaran.'
                : `Hadiah dikirim ke ${s.target_kind === 'phone' ? 'nomor' : 'email'} ${maskTarget(r.target)}.`} />
          <Hint icon="refresh-outline" text="Kalau penukaran gagal, poin dikembalikan penuh ke Dompet Poin." last />
        </Card>
      ) : null}

      {UI_PREVIEW && r.status === 'processing' ? (
        <View style={{ marginTop: space.md }}>
          <Banner tone="demo" icon="flask-outline" text="Mode Demo: penukaran ini hanya contoh dan tidak ada saldo sungguhan yang dikirim. Untuk melihat statusnya berubah, buka Profil › Dashboard administrator › Penukaran poin, lalu tandai selesai." />
        </View>
      ) : null}

      {r.status === 'completed' && r.voucher_code ? (
        <View style={{ marginTop: space.md, borderRadius: radius.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gold, backgroundColor: colors.goldBg, padding: space.lg, alignItems: 'center' }}>
          <Text style={{ color: colors.goldLight, fontWeight: '700' }}>Kode voucher</Text>
          <Text selectable style={{ color: colors.white, fontSize: 24, fontWeight: '800', letterSpacing: 2, marginTop: 4 }}>{r.voucher_code}</Text>
          <Text style={[font.tiny, { marginTop: 4 }]}>Tekan lama untuk menyalin.</Text>
        </View>
      ) : null}

      <Card style={{ marginTop: space.md }}>
        <Row k="ID penukaran" v={`#WR${r.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`} />
        <Row k={s.target_kind === 'phone' ? 'Nomor HP' : 'Email'} v={maskTarget(r.target)} />
        <Row k="Nominal" v={fmtRp(s.nominal_rp)} />
        <Row k="Poin" v={`${fmtInt(r.points)} Poin`} />
      </Card>

      <PillButton title="Lihat Riwayat Penukaran" tone="green" trailing={false} height={54} style={{ marginTop: space.xl }} onPress={() => router.push('/redemptions')} />
      <PillButton title="Kembali ke Beranda" tone="outline" height={50} style={{ marginTop: space.sm }} onPress={() => router.replace('/home')} />
    </Screen>
  );
}

function Step({ label, sub, done, active, failed, last }: { label: string; sub?: string; done?: boolean; active?: boolean; failed?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ alignItems: 'center', width: 26 }}>
        {failed ? (
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={15} color="#fff" /></View>
        ) : done ? (
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="checkmark" size={15} color="#fff" /></View>
        ) : active ? <ActivityIndicator size="small" color={colors.gold} style={{ width: 24, height: 24 }} />
          : <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.borderHi }} />}
        {!last ? <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: done ? colors.primary : colors.border }} /> : null}
      </View>
      <View style={{ flex: 1, marginLeft: space.md, paddingBottom: last ? 0 : space.md }}>
        <Text style={{ color: done || active || failed ? colors.text : colors.textMuted, fontWeight: active ? '800' : '600', fontSize: 15 }}>{label}</Text>
        {sub ? <Text style={font.tiny}>{sub}</Text> : null}
      </View>
    </View>
  );
}

function Hint({ icon, text, dot, last }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; dot?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: last ? 0 : space.sm }}>
      <View style={{ width: 20, alignItems: 'center', paddingTop: 1 }}>
        <Ionicons name={icon} size={dot ? 10 : 16} color={dot ? colors.danger : colors.textMuted} style={dot ? { marginTop: 4 } : undefined} />
      </View>
      <Text style={[font.small, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={font.small}>{k}</Text>
      <Text selectable style={{ color: colors.text, fontWeight: '600' }}>{v}</Text>
    </View>
  );
}
