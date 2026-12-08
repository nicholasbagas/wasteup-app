import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Image, Linking, Pressable, Text, View } from 'react-native';
import { MiniBin } from '@/components/BinIllustration';
import { DepositRow } from '@/components/DepositRow';
import { Banner, Card, Empty, Pill, Screen, SectionTitle, Stat } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtWeight } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Deposit, SessionRow } from '@/lib/types';
import { firstName, useAuth } from '@/store/auth';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, shadow, space } from '@/theme';

const TIPS = [
  { icon: 'water-outline' as const, title: 'Kosongkan botol', text: 'Botol yang masih berisi ditolak mesin. Habiskan atau buang isinya dulu.' },
  { icon: 'barcode-outline' as const, title: 'Barcode menghadap ke atas', text: 'Masukkan botol rebah, bagian bawah dulu. Barcode terbaca = poin penuh; tanpa barcode poin × 0,5.' },
  { icon: 'ban-outline' as const, title: 'Hanya PET & HDPE', text: 'Kaleng dan benda logam ditolak sensor induktif. Lepas label logam bila ada.' },
  { icon: 'repeat-outline' as const, title: 'Kenapa PET bisa didaur ulang?', text: 'PET dan HDPE adalah termoplastik: bisa dilelehkan dan dibentuk ulang menjadi serat, botol, atau wadah baru.' },
];

export default function Home() {
  const profile = useAuth((s) => s.profile);
  const wallet = useWallet((s) => s.wallet);
  const sync = useWallet((s) => s.sync);
  const version = useWallet((s) => s.version);
  const [last, setLast] = useState<Deposit | null>(null);
  const [live, setLive] = useState<(SessionRow & { machines?: { machine_name: string } }) | null>(null);
  const [lastMachine, setLastMachine] = useState<{ name: string; at: string; id: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [{ data: d }, { data: s }] = await Promise.all([
      supabase.from('deposits').select('*, machines(machine_name, machine_code), products(product_name)').order('created_at', { ascending: false }).limit(1),
      supabase.from('sessions').select('*, machines(machine_name)').order('started_at', { ascending: false }).limit(1),
    ]);
    setLast((d?.[0] as Deposit) ?? null);
    const sess = s?.[0] as any;
    setLive(sess && ['pending', 'active'].includes(sess.session_status) && sess.origin === 'app' ? sess : null);
    setLastMachine(sess ? { name: sess.machines?.machine_name ?? 'Mesin WasteUp', at: sess.started_at, id: sess.machine_id } : null);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await Promise.all([load(), useWallet.getState().load()]); setRefreshing(false); }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.lg }}>
        <MiniBin size={36} />
        <View style={{ flex: 1, marginLeft: space.sm }}>
          <Text style={font.small}>Halo,</Text>
          <Text style={font.h2} numberOfLines={1}>{firstName(profile)} 👋</Text>
        </View>
        <Pressable accessibilityLabel="Notifikasi" onPress={() => router.push('/notifications')} style={{ marginRight: space.md }} hitSlop={8}>
          <Ionicons name="notifications-outline" size={26} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => router.push('/profile')} accessibilityLabel="Profil">
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={{ width: 40, height: 40, borderRadius: 20 }} />
          ) : (
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.primary, fontWeight: '800' }}>{firstName(profile).charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {sync === 'offline' ? <Banner tone="warning" icon="cloud-offline" text="Koneksi realtime terputus. Saldo yang tampil mungkin belum terbaru." /> : null}

      {live ? (
        <Card onPress={() => router.push({ pathname: '/session/[id]', params: { id: live.id } })} style={{ backgroundColor: colors.infoBg, marginBottom: space.md }}>
          <Text style={{ color: colors.info, fontWeight: '800' }}>SESI AKTIF · {live.machines?.machine_name}</Text>
          <Text style={font.small}>{live.total_bottles} botol · {fmtInt(live.total_points)} poin · ketuk untuk membuka</Text>
        </Card>
      ) : null}

      {/* Kartu saldo */}
      <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, ...shadow }}>
        <Text style={{ color: '#CDEEDD', fontWeight: '700', letterSpacing: 1 }}>SALDO WASTEUP</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 }}>
          <Text style={{ color: colors.white, fontSize: 40, fontWeight: '900' }}>{wallet ? fmtInt(wallet.balance) : '–'}</Text>
          <Text style={{ color: colors.white, fontSize: 18, fontWeight: '700', marginLeft: 6, marginBottom: 8 }}>Poin</Text>
        </View>
        <Pressable onPress={() => router.push('/wallet')} style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
          <Text style={{ color: colors.white, fontWeight: '700' }}>Lihat detail</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.white} />
        </Pressable>
      </View>

      {/* Tombol utama */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/scanner')}
        style={({ pressed }) => [{ marginTop: space.lg, backgroundColor: colors.black, borderRadius: radius.xl, padding: space.xl, flexDirection: 'row', alignItems: 'center', ...shadow }, pressed && { opacity: 0.9 }]}
      >
        <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="scan" size={32} color={colors.white} />
        </View>
        <View style={{ marginLeft: space.lg, flex: 1 }}>
          <Text style={{ color: colors.white, fontSize: 22, fontWeight: '900' }}>SCAN MESIN</Text>
          <Text style={{ color: '#B9C4BE', fontSize: 13 }}>Pindai QR di layar mesin WasteUp</Text>
        </View>
        <Ionicons name="arrow-forward-circle" size={32} color={colors.secondary} />
      </Pressable>
      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.md }}>
        <Card onPress={() => router.push('/history')} style={{ flex: 1, alignItems: 'center', padding: space.md }}>
          <Ionicons name="time" size={24} color={colors.primary} />
          <Text style={{ fontWeight: '800', marginTop: 4, color: colors.text }}>RIWAYAT</Text>
        </Card>
        <Card onPress={() => router.push('/machines')} style={{ flex: 1, alignItems: 'center', padding: space.md }}>
          <Ionicons name="location" size={24} color={colors.primary} />
          <Text style={{ fontWeight: '800', marginTop: 4, color: colors.text }}>LOKASI MESIN</Text>
        </Card>
      </View>

      {/* Statistik */}
      <SectionTitle title="Statistik kamu" />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat icon="water" label="Botol terkumpul" value={fmtInt(wallet?.total_bottles)} />
        <Stat icon="barbell" label="Berat terkumpul" value={fmtWeight(wallet?.total_weight_g)} />
        <Stat icon="trending-up" label="Poin diperoleh" value={fmtInt(wallet?.total_earned)} />
      </View>

      {/* Aktivitas */}
      <SectionTitle title="Aktivitas terakhir" action="Semua" onAction={() => router.push('/history')} />
      <Card>
        {last ? (
          <DepositRow
            d={{ ...last, product_name: last.products?.product_name, machine_name: last.machines?.machine_name }}
            onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: last.id } })}
          />
        ) : (
          <Empty icon="leaf-outline" title="Belum ada setoran" text="Scan QR mesin WasteUp dan setorkan botol plastik pertamamu." />
        )}
        {lastMachine ? (
          <Pressable onPress={() => router.push({ pathname: '/machine/[id]', params: { id: lastMachine.id } })} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md, marginTop: space.sm }}>
            <Ionicons name="hardware-chip-outline" size={18} color={colors.textMuted} />
            <Text style={[font.small, { flex: 1, marginLeft: 8 }]}>Mesin terakhir: <Text style={{ fontWeight: '700', color: colors.text }}>{lastMachine.name}</Text> · {fmtDateTime(lastMachine.at)}</Text>
          </Pressable>
        ) : null}
      </Card>

      {/* Edukasi */}
      <SectionTitle title="Edukasi" action="Cara kerja mesin" onAction={() => router.push('/how-it-works')} />
      {TIPS.map((t) => (
        <Card key={t.title} style={{ flexDirection: 'row', marginBottom: space.sm, padding: space.md }}>
          <Ionicons name={t.icon} size={22} color={colors.primary} style={{ marginTop: 2 }} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <Text style={[font.body, { fontWeight: '700' }]}>{t.title}</Text>
            <Text style={font.small}>{t.text}</Text>
          </View>
        </Card>
      ))}
      <Card style={{ padding: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[font.body, { fontWeight: '700' }]}>Berita & data lingkungan</Text>
          <Pill label="Sumber resmi" tone="blue" />
        </View>
        <Text style={[font.small, { marginTop: 4 }]}>Kami tidak membuat berita sendiri. Baca data dan kabar terbaru langsung dari sumbernya:</Text>
        <Pressable onPress={() => Linking.openURL('https://sipsn.menlhk.go.id/sipsn/')} style={{ paddingVertical: 8 }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>SIPSN KLHK — data timbulan & komposisi sampah ↗</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openURL('https://www.menlhk.go.id/')} style={{ paddingVertical: 4 }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>Kementerian Lingkungan Hidup — berita ↗</Text>
        </Pressable>
      </Card>
      <Pressable onPress={() => router.push('/demo')} style={{ marginTop: space.lg, alignItems: 'center' }}>
        <Text style={{ color: colors.demo, fontWeight: '700' }}>Coba Mode Demo (simulasi, bukan mesin fisik)</Text>
      </Pressable>
    </Screen>
  );
}
