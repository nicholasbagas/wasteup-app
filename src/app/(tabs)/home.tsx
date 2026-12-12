import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';
import { Text } from '@/components/AppText';
import { Bottle, BottleBadge, Gradient, GoldCoin, LeafGlow, OutlineChip, PillButton, ScaleIcon, useGradId } from '@/components/Brand';
import { TruckIcon } from '@/components/TruckIcon';
import { LogoMark } from '@/components/Logo';
import { Banner, Card, Empty, Screen, SectionTitle, Skeleton, SkeletonList } from '@/components/ui';
import { fmtDateTime, fmtDistance, fmtInt, fmtWeight, haversineKm } from '@/lib/format';
import { machineStatus } from '@/lib/machineStatus';
import { supabase } from '@/lib/supabase';
import type { LeaderboardData, Machine, Redemption, SessionRow, WalletActivity } from '@/lib/types';
import { firstName, useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { useWallet } from '@/store/wallet';
import { colors, font, gradients, radius, space } from '@/theme';

/** Satu tips per hari (bergilir). */
const TIPS = [
  { icon: 'water-outline' as const, title: 'Kosongkan botol dulu', text: 'Botol yang masih berisi ditolak mesin. Habiskan atau buang isinya sebelum disetor.' },
  { icon: 'pricetag-outline' as const, title: 'Biarkan labelnya terpasang', text: 'Botol utuh berlabel lebih mudah dikenali kamera mesin. Dikenali pasti = poin penuh, hanya ukuran = setengah.' },
  { icon: 'ban-outline' as const, title: 'Khusus botol plastik', text: 'Mesin WasteUp menerima botol PET dan HDPE. Kaleng dan benda logam dikenali kamera lalu ditolak.' },
  { icon: 'repeat-outline' as const, title: 'Kenapa PET bisa didaur ulang?', text: 'PET dan HDPE bisa dilelehkan dan dibentuk ulang menjadi serat, botol, atau wadah baru.' },
];

type LastSession = SessionRow & { machines?: { machine_name: string } };

export default function Home() {
  const profile = useAuth((s) => s.profile);
  const wallet = useWallet((s) => s.wallet);
  const sync = useWallet((s) => s.sync);
  const version = useWallet((s) => s.version);
  const [recent, setRecent] = useState<WalletActivity | null | undefined>(undefined);
  const [lastGain, setLastGain] = useState<number | null>(null);
  const [lastSession, setLastSession] = useState<LastSession | null>(null);
  const [nearest, setNearest] = useState<{ m: Machine; km: number | null; why: 'near' | 'last' | 'any' } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [board, setBoard] = useState<LeaderboardData | null>(null);
  const [processed, setProcessed] = useState<Redemption[]>([]);
  const notifSeenAt = usePrefs((s) => s.notifSeenAt);
  const setPrefs = usePrefs((s) => s.set);
  // Penukaran yang selesai/ditolak sesudah pengguna terakhir membuka Notifikasi = kabar baru.
  const fresh = processed.filter((r) => r.processed_at && (!notifSeenAt || r.processed_at > notifSeenAt));
  const tip = useMemo(() => TIPS[Math.floor(Date.now() / 86400000) % TIPS.length], []);

  const load = useCallback(async () => {
    const [{ data: act }, { data: s }, { data: ms }, { data: lb }, { data: rd }] = await Promise.all([
      // Satu sumber "transaksi": view wallet_activity (setoran digabung per struk). Lihat migrasi 20261211020000.
      supabase.from('wallet_activity').select('*').order('created_at', { ascending: false }).order('last_seq', { ascending: false }).limit(10),
      supabase.from('sessions').select('*, machines(machine_name)').order('started_at', { ascending: false }).limit(1),
      supabase.from('machine_map').select('*'),
      supabase.rpc('leaderboard', { p_period: 'month' }),
      supabase.from('redemptions').select('*').order('created_at', { ascending: false }).limit(10),
    ]);
    setProcessed(((rd as Redemption[]) ?? []).filter((r) => r.status !== 'processing' && r.processed_at)
      .sort((a, b) => (a.processed_at! < b.processed_at! ? 1 : -1)));
    const acts = (act as WalletActivity[]) ?? [];
    setRecent(acts.find((a) => a.kind === 'deposit') ?? null);
    setBoard((lb as LeaderboardData) ?? null);
    const sess = (s?.[0] as LastSession) ?? null;
    setLastSession(sess);
    // "Transaksi terakhir" = total satu struk (+158 untuk 4 botol), bukan satu botol.
    const lastAct = acts[0] ?? null;
    setLastGain(lastAct && lastAct.points > 0 ? lastAct.points : null);

    // Mesin terdekat: lokasi hanya dipakai kalau izin SUDAH diberikan (Home tidak memunculkan dialog izin).
    const list = ((ms as Machine[]) ?? []).filter((m) => m.operational_status !== 'inactive');
    let me: { lat: number; lng: number } | null = null;
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.granted) {
        const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        if (pos) me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      }
    } catch { /* lokasi tidak tersedia: tampilkan tanpa jarak */ }
    if (me) {
      const here = me;
      const withKm = list.filter((m) => m.latitude != null && m.longitude != null)
        .map((m) => ({ m, km: haversineKm(here, { lat: m.latitude as number, lng: m.longitude as number }) }))
        .sort((a, b) => a.km - b.km);
      if (withKm[0]) return setNearest({ ...withKm[0], why: 'near' });
    }
    const last = sess ? list.find((m) => m.id === sess.machine_id) : undefined;
    setNearest(last ? { m: last, km: null, why: 'last' } : list[0] ? { m: list[0], km: null, why: 'any' } : null);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  const live = lastSession && ['pending', 'active'].includes(lastSession.session_status) && lastSession.origin === 'app' ? lastSession : null;
  const name = firstName(profile);
  const gid_homeSwoosh = useGradId('sw');

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await Promise.all([load(), useWallet.getState().load()]); setRefreshing(false); }}>
      {/* Hiasan latar: bola dunia + daun samar di kanan atas (dekoratif saja) */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 44, right: -44, opacity: 0.2 }} importantForAccessibility="no-hide-descendants">
        <Ionicons name="earth" size={190} color={colors.primary} />
      </View>
      <LeafGlow size={110} style={{ top: 120, right: 100 }} opacity={0.2} />

      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <LogoMark size={44} />
        <View style={{ flex: 1, marginLeft: space.sm }}>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', lineHeight: 26 }}>WasteUp</Text>
          <Text style={{ color: colors.text, fontSize: 12 }}>Your Waste, Your <Text style={{ color: colors.gold, fontSize: 12, fontWeight: '700' }}>Value.</Text></Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={fresh.length ? `Notifikasi, ${fresh.length} baru` : 'Notifikasi'} onPress={() => router.push('/notifications')} hitSlop={10}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications-outline" size={24} color={colors.text} />
          {fresh.length ? <View style={{ position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.bg }} /> : null}
        </Pressable>
        <View style={{ width: 1, height: 28, backgroundColor: colors.border, marginHorizontal: space.sm }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Profil" onPress={() => router.push('/profile')}>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: colors.borderHi }} />
          ) : (
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.mint, borderWidth: 2, borderColor: colors.borderHi, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.secondary, fontWeight: '800', fontSize: 18 }}>{name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Sapaan */}
      <View style={{ marginTop: space.xl, marginBottom: space.lg, paddingRight: 80 }}>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }} numberOfLines={2} maxFontSizeMultiplier={1.3}>Halo, {name}! 👋</Text>
        <Text style={{ color: colors.textMuted, fontSize: 15, lineHeight: 22, marginTop: 4 }}>Terus berkontribusi untuk lingkungan yang lebih bersih!</Text>
      </View>

      {sync === 'offline' ? <Banner tone="warning" icon="cloud-offline" text="Koneksi ke server terputus. Saldo yang tampil mungkin belum terbaru. Tarik layar ke bawah untuk memuat ulang." /> : null}

      {live ? (
        <Card onPress={() => router.push({ pathname: '/session/[id]', params: { id: live.id } })} style={{ backgroundColor: colors.infoBg, borderColor: colors.info, marginBottom: space.md, flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="radio-outline" size={22} color={colors.info} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <Text style={{ color: colors.info, fontWeight: '800' }}>Sesi penyetoran sedang berjalan</Text>
            <Text style={font.small}>{live.machines?.machine_name} · {live.total_bottles} botol · {fmtInt(live.total_points)} poin</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.info} />
        </Card>
      ) : null}

      {/* Saldo poin */}
      <Gradient stops={gradients.card} style={{ borderRadius: radius.xl, borderWidth: 1, borderColor: colors.borderHi }}>
        <Svg pointerEvents="none" width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Defs>
            <SvgLinearGradient id={gid_homeSwoosh} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={colors.goldDark} stopOpacity="0.2" /><Stop offset="1" stopColor={colors.goldLight} stopOpacity="0.95" />
            </SvgLinearGradient>
          </Defs>
          <Path d="M58 0 C 70 30, 86 4, 100 24 L 100 0 Z" fill={`url(#${gid_homeSwoosh})`} />
          <Path d="M58 0 C 70 30, 86 4, 100 24" stroke={colors.goldLight} strokeWidth="0.6" fill="none" opacity="0.8" />
        </Svg>
        <View style={{ padding: space.lg, paddingVertical: space.xl, flexDirection: 'row', alignItems: 'center' }}>
          <GoldCoin size={58} />
          <View style={{ flex: 1, marginLeft: space.lg }}>
            {/* Bungkus (wrap) agar label & tombol tidak bertumpuk saat ukuran huruf sistem besar. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <Text style={{ color: colors.text, fontSize: 14, flexShrink: 1, minWidth: 90 }}>Saldo Poin Kamu</Text>
              <OutlineChip label="Lihat Detail" onPress={() => router.push('/points')} />
            </View>
            {wallet ? (
              <Text style={{ color: colors.white, fontSize: 36, fontWeight: '800', lineHeight: 44 }} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} accessibilityLabel={`${fmtInt(wallet.balance)} poin`}>
                {fmtInt(wallet.balance)} <Text style={{ fontSize: 20, fontWeight: '700', color: colors.white }}>Poin</Text>
              </Text>
            ) : <Skeleton width={130} height={36} style={{ marginVertical: 4 }} />}
            {lastGain ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="arrow-up" size={14} color={colors.secondary} />
                <Text style={{ color: colors.textMuted, fontSize: 13, marginLeft: 4, flexShrink: 1 }}><Text style={{ color: colors.secondary, fontSize: 13, fontWeight: '700' }}>+{fmtInt(lastGain)}</Text> dari transaksi terakhir</Text>
              </View>
            ) : <Text style={{ color: colors.textFaint, fontSize: 13 }}>Poin bertambah setelah server mengonfirmasi.</Text>}
          </View>
        </View>
      </Gradient>

      {/* Kabar penukaran (prinsip "hadiah cepat": pengguna langsung tahu saat hadiahnya terkirim) */}
      {fresh[0] ? (() => {
        const r = fresh[0];
        const ok = r.status === 'completed';
        return (
          <Card onPress={() => { setPrefs({ notifSeenAt: new Date().toISOString() }); router.push({ pathname: '/redemption/[id]', params: { id: r.id } }); }}
            accessibilityLabel={ok ? `${r.reward_snapshot.title} sudah dikirim` : `Penukaran ${r.reward_snapshot.title} ditolak, poin dikembalikan`}
            style={{ marginTop: space.lg, flexDirection: 'row', alignItems: 'center', borderColor: ok ? colors.primary : colors.danger }}>
            <Ionicons name={ok ? 'checkmark-circle' : 'arrow-undo-circle'} size={30} color={ok ? colors.secondary : colors.danger} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '800' }]}>{ok ? `${r.reward_snapshot.title} sudah dikirim` : 'Penukaran ditolak'}</Text>
              <Text style={font.tiny}>{ok
                ? `${r.reward_snapshot.target_kind === 'email' ? 'Cek email' : 'Cek aplikasi ' + r.reward_snapshot.provider}-mu · ${fmtDateTime(r.processed_at!)}`
                : `${fmtInt(r.points)} poin sudah dikembalikan ke saldomu · ${fmtDateTime(r.processed_at!)}`}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Card>
        );
      })() : null}

      {/* Aksi utama */}
      <PillButton title="Scan QR untuk Setor" icon="scan-outline" onPress={() => router.push('/scanner')}
        accessibilityLabel="Scan QR struk dari layar mesin" style={{ marginTop: space.lg }} height={64} />

      {/* Waste Pickup */}
      <Card onPress={() => router.push('/pickup')} style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
          <TruckIcon size={26} color={colors.secondary} />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[font.body, { fontWeight: '700' }]}>Waste Pickup</Text>
            <View style={{ backgroundColor: colors.goldBg, borderRadius: radius.pill, paddingHorizontal: 8, marginLeft: 6 }}>
              <Text style={{ color: colors.goldLight, fontSize: 11, fontWeight: '800' }}>BARU</Text>
            </View>
          </View>
          <Text style={font.tiny}>Banyak botol plastik? Petugas kami jemput ke alamatmu.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>

      {/* Statistik */}
      <Card style={{ marginTop: space.lg, paddingHorizontal: space.md }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, gap: 4 }}>
          <Text style={[font.h3, { flexShrink: 1 }]}>Statistik Daur Ulang Kamu</Text>
          <Pressable onPress={() => router.push('/points')} hitSlop={10} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 8 }}>
            <Text style={{ color: colors.secondary, fontWeight: '600', fontSize: 13 }}>Lihat Semua</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.secondary} style={{ marginLeft: 4 }} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', marginTop: space.lg }}>
          <StatCol icon={<Bottle height={34} />} value={wallet ? fmtInt(wallet.total_bottles) : null} label="Botol Terkumpul" />
          <View style={{ width: 1, backgroundColor: colors.border }} />
          <StatCol icon={<ScaleIcon size={28} />} value={wallet ? fmtWeight(wallet.total_weight_g) : null} label="Total Berat" />
          <View style={{ width: 1, backgroundColor: colors.border }} />
          <StatCol icon={<Ionicons name="star" size={26} color={colors.gold} />} value={wallet ? fmtInt(wallet.total_earned) : null} label="Total Poin" />
        </View>
      </Card>

      {/* Papan peringkat & dampak (umpan balik + pengakuan sosial) */}
      <Card onPress={() => router.push('/leaderboard')} style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.goldBg, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="trophy" size={22} color={colors.gold} />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <Text style={[font.body, { fontWeight: '700' }]}>Peringkat & Dampak</Text>
          <Text style={font.tiny}>
            {board?.me.rank ? `Kamu peringkat #${board.me.rank} bulan ini` : 'Setor botol bulan ini untuk masuk peringkat'}
            {board ? ` · komunitas ${fmtInt(board.community.bottles)} botol` : ''}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>

      {/* Aktivitas terbaru */}
      <SectionTitle title="Aktivitas Terbaru" action={recent ? 'Lihat Semua' : undefined} onAction={() => router.push('/history')} />
      <Card style={{ paddingVertical: space.xs }}>
        {recent === undefined ? <SkeletonList rows={1} /> : recent ? (
          <ActivityRow a={recent} onPress={() => recent.session_id
            ? router.push({ pathname: '/session/[id]', params: { id: recent.session_id } })
            : router.push({ pathname: '/transaction/[id]', params: { id: recent.reference_id } })} />
        ) : (
          <Empty icon="leaf-outline" title="Belum ada setoran" text="Setor botol di mesin, tekan Selesai, lalu scan QR struk yang muncul." />
        )}
      </Card>

      {/* Mesin terdekat */}
      {nearest ? (() => {
        const st = machineStatus(nearest.m);
        return (
          <Card style={{ marginTop: space.lg, flexDirection: 'row', alignItems: 'stretch', padding: 0, overflow: 'hidden' }}
            onPress={() => router.push({ pathname: '/machine/[id]', params: { id: nearest.m.id } })}>
            <Gradient stops={gradients.hero} style={{ width: 64, alignItems: 'center', justifyContent: 'center', minHeight: 84 }}>
              <Ionicons name="location" size={30} color={colors.secondary} />
            </Gradient>
            <View style={{ flex: 1, padding: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>
                {nearest.why === 'near' ? 'Mesin Terdekat' : nearest.why === 'last' ? 'Mesin Terakhir' : 'Mesin WasteUp'}
              </Text>
              <Text style={font.tiny} numberOfLines={2}>
                {nearest.km != null ? `${fmtDistance(nearest.km)} • ` : ''}{nearest.m.location || nearest.m.machine_name}
              </Text>
              {/* Baris status + tombol dibungkus agar tidak memotong judul saat huruf besar. */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 6 }}>
                <Text style={[font.tiny, { color: st.color, fontWeight: '700' }]}>{st.label}</Text>
                <OutlineChip label="Lihat Peta" onPress={() => router.push('/machines')} />
              </View>
            </View>
          </Card>
        );
      })() : null}

      {/* Edukasi */}
      <Card style={{ flexDirection: 'row', marginTop: space.lg }} onPress={() => router.push('/guide')}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={tip.icon} size={20} color={colors.secondary} />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <Text style={[font.tiny, { color: colors.gold, fontWeight: '700' }]}>TIPS HARI INI</Text>
          <Text style={[font.body, { fontWeight: '700' }]}>{tip.title}</Text>
          <Text style={font.small}>{tip.text}</Text>
        </View>
      </Card>

      <Pressable accessibilityRole="button" onPress={() => router.push('/demo')} style={{ marginTop: space.lg, alignItems: 'center', minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ color: colors.demo, fontWeight: '700' }}>Coba Mode Demo (simulasi mesin)</Text>
      </Pressable>
    </Screen>
  );
}

/** Satu struk = satu baris: "Setoran 4 botol · +158 Poin". Ketuk untuk rincian per botol. */
function ActivityRow({ a, onPress }: { a: WalletActivity; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Setoran ${a.bottles} botol, plus ${a.points} poin`}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 }, pressed && { opacity: 0.7 }]}>
      <BottleBadge size={46} />
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { fontWeight: '700' }]}>Setoran {fmtInt(a.bottles)} botol</Text>
        <Text style={font.tiny}>{fmtDateTime(a.created_at)}{a.machine_name ? ` · ${a.machine_name}` : ''}</Text>
      </View>
      <Text style={{ fontWeight: '800', fontSize: 16, color: colors.secondary }}>+{fmtInt(a.points)} Poin</Text>
    </Pressable>
  );
}

/** Kolom statistik vertikal (ikon, angka, label): tiap kolom dapat lebar penuh sehingga tidak terpotong di huruf besar. */
function StatCol({ icon, value, label }: { icon: React.ReactNode; value: string | null; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }} accessible accessibilityLabel={value != null ? `${label}: ${value}` : label}>
      <View style={{ height: 34, justifyContent: 'center' }}>{icon}</View>
      {value != null ? (
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 4, textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={1.2}>{value}</Text>
      ) : <Skeleton width={40} height={18} style={{ marginTop: 4 }} />}
      <Text style={[font.tiny, { lineHeight: 15, textAlign: 'center' }]}>{label}</Text>
    </View>
  );
}
