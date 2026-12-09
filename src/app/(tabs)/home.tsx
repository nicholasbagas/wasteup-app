import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { DepositRow } from '@/components/DepositRow';
import { LogoMark } from '@/components/Logo';
import { Banner, Card, Empty, Pill, Screen, SectionTitle, Skeleton, SkeletonList } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtWeight } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Deposit, Machine, SessionRow } from '@/lib/types';
import { firstName, useAuth } from '@/store/auth';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, space } from '@/theme';

/** Satu tips per hari (bergilir), supaya Home tidak penuh kartu. */
const TIPS = [
  { icon: 'water-outline' as const, title: 'Kosongkan botol dulu', text: 'Botol yang masih berisi ditolak mesin. Habiskan atau buang isinya sebelum disetor.' },
  { icon: 'barcode-outline' as const, title: 'Barcode menghadap ke atas', text: 'Masukkan botol rebah, bagian bawah dulu. Barcode terbaca = poin penuh, tidak terbaca = setengah.' },
  { icon: 'ban-outline' as const, title: 'Khusus botol plastik', text: 'Smart Lid menerima botol PET dan HDPE. Kaleng dan benda logam ditolak sensor induktif.' },
  { icon: 'repeat-outline' as const, title: 'Kenapa PET bisa didaur ulang?', text: 'PET dan HDPE bisa dilelehkan dan dibentuk ulang menjadi serat, botol, atau wadah baru.' },
];

type LastSession = SessionRow & { machines?: { machine_name: string } };

export default function Home() {
  const profile = useAuth((s) => s.profile);
  const wallet = useWallet((s) => s.wallet);
  const sync = useWallet((s) => s.sync);
  const version = useWallet((s) => s.version);
  const [recent, setRecent] = useState<Deposit[] | null>(null);
  const [lastSession, setLastSession] = useState<LastSession | null>(null);
  const [machine, setMachine] = useState<Machine | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const tip = useMemo(() => TIPS[Math.floor(Date.now() / 86400000) % TIPS.length], []);

  const load = useCallback(async () => {
    const [{ data: d }, { data: s }] = await Promise.all([
      supabase.from('deposits').select('*, machines(machine_name, machine_code), products(product_name)').order('created_at', { ascending: false }).limit(2),
      supabase.from('sessions').select('*, machines(machine_name)').order('started_at', { ascending: false }).limit(1),
    ]);
    setRecent((d as Deposit[]) ?? []);
    const sess = (s?.[0] as LastSession) ?? null;
    setLastSession(sess);
    if (sess) {
      const { data: m } = await supabase.from('machine_map').select('*').eq('id', sess.machine_id).maybeSingle();
      setMachine((m as Machine) ?? null);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load, version]));

  const live = lastSession && ['pending', 'active'].includes(lastSession.session_status) && lastSession.origin === 'app' ? lastSession : null;

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await Promise.all([load(), useWallet.getState().load()]); setRefreshing(false); }}>
      {/* Sapaan */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.lg }}>
        <LogoMark size={40} />
        <View style={{ flex: 1, marginLeft: space.md }}>
          <Text style={font.small}>Selamat datang kembali,</Text>
          <Text style={font.h2} numberOfLines={1}>{firstName(profile)}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Notifikasi" onPress={() => router.push('/notifications')} hitSlop={10}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, marginRight: space.sm }}>
          <Ionicons name="notifications-outline" size={22} color={colors.text} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Profil" onPress={() => router.push('/profile')}>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 17 }}>{firstName(profile).charAt(0).toUpperCase()}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {sync === 'offline' ? <Banner tone="warning" icon="cloud-offline" text="Koneksi ke server terputus. Saldo yang tampil mungkin belum terbaru. Tarik layar ke bawah untuk memuat ulang." /> : null}

      {live ? (
        <Card onPress={() => router.push({ pathname: '/session/[id]', params: { id: live.id } })} style={{ backgroundColor: colors.infoBg, borderColor: '#C8DBF2', marginBottom: space.md, flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="radio-outline" size={22} color={colors.info} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <Text style={{ color: colors.info, fontWeight: '800' }}>Sesi penyetoran sedang berjalan</Text>
            <Text style={font.small}>{live.machines?.machine_name} · {live.total_bottles} botol · {fmtInt(live.total_points)} poin</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.info} />
        </Card>
      ) : null}

      {/* Fokus utama 1: poin */}
      <Pressable accessibilityRole="button" accessibilityLabel={`Saldo ${wallet ? fmtInt(wallet.balance) : ''} poin. Lihat rincian`} onPress={() => router.push('/points')}
        style={({ pressed }) => [{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl }, pressed && { opacity: 0.92 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: colors.gold, marginRight: 8 }} />
          <Text style={{ color: '#CDEEDD', fontWeight: '700' }}>Saldo poin</Text>
        </View>
        {wallet ? (
          <Text style={{ color: colors.white, fontSize: 40, fontWeight: '800', marginTop: 6 }}>{fmtInt(wallet.balance)} <Text style={{ fontSize: 18, fontWeight: '700', color: colors.white }}>poin</Text></Text>
        ) : <Skeleton width={140} height={40} style={{ marginTop: 10, backgroundColor: 'rgba(255,255,255,0.25)' }} />}
        <View style={{ flexDirection: 'row', marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CDEEDD', fontSize: 12 }}>Botol disetor</Text>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 16 }}>{fmtInt(wallet?.total_bottles)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CDEEDD', fontSize: 12 }}>Berat terkumpul</Text>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 16 }}>{fmtWeight(wallet?.total_weight_g)}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end' }}>
            <Text style={{ color: colors.white, fontWeight: '700' }}>Rincian</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.white} />
          </View>
        </View>
      </Pressable>

      {/* Fokus utama 2: Scan QR */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan QR mesin untuk mulai setor botol"
        onPress={() => router.push('/scanner')}
        style={({ pressed }) => [{ marginTop: space.md, backgroundColor: colors.white, borderRadius: radius.xl, padding: space.lg, flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: colors.primary }, pressed && { backgroundColor: colors.mint, transform: [{ scale: 0.99 }] }]}
      >
        <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="qr-code-outline" size={30} color={colors.white} />
        </View>
        <View style={{ marginLeft: space.lg, flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 19, fontWeight: '800' }}>Scan QR mesin</Text>
          <Text style={font.small}>Mulai setor botol di Smart Lid WasteUp</Text>
        </View>
        <Ionicons name="arrow-forward" size={24} color={colors.primary} />
      </Pressable>

      {/* Aktivitas terakhir */}
      <SectionTitle title="Aktivitas terakhir" action={recent && recent.length ? 'Lihat semua' : undefined} onAction={() => router.push('/history')} />
      <Card style={{ paddingVertical: space.xs }}>
        {recent === null ? <SkeletonList rows={2} /> : recent.length ? recent.map((d) => (
          <DepositRow key={d.id}
            d={{ ...d, product_name: d.products?.product_name, machine_name: d.machines?.machine_name }}
            onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: d.id } })}
          />
        )) : (
          <Empty icon="leaf-outline" title="Belum ada setoran" text="Scan QR di layar mesin, lalu masukkan botol plastik pertamamu." />
        )}
      </Card>

      {/* Status mesin terakhir */}
      {machine ? (
        <Card onPress={() => router.push({ pathname: '/machine/[id]', params: { id: machine.id } })} style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', padding: space.md }}>
          <Ionicons name="hardware-chip-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1, marginLeft: space.md }}>
            <Text style={[font.body, { fontWeight: '700' }]} numberOfLines={1}>{machine.machine_name}</Text>
            <Text style={font.tiny}>Mesin terakhir dipakai · {fmtDateTime(lastSession?.started_at)}</Text>
          </View>
          <Pill
            label={!machine.is_online ? 'Offline' : machine.operational_status === 'full' ? 'Penuh' : machine.operational_status === 'active' ? 'Siap' : 'Perawatan'}
            icon={!machine.is_online ? 'cloud-offline-outline' : machine.operational_status === 'active' ? 'checkmark-circle' : 'alert-circle'}
            tone={!machine.is_online ? 'gray' : machine.operational_status === 'active' ? 'green' : 'yellow'}
          />
        </Card>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => router.push('/machines')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: space.md, minHeight: 44 }}>
        <Ionicons name="location-outline" size={18} color={colors.primary} />
        <Text style={{ color: colors.primary, fontWeight: '700', marginLeft: 6 }}>Cari lokasi mesin terdekat</Text>
      </Pressable>

      {/* Reward */}
      <Card onPress={() => router.push('/reward')} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.goldBg, borderColor: '#EBD9A8' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="gift-outline" size={20} color={colors.white} />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <Text style={[font.body, { fontWeight: '700' }]}>Penukaran poin segera hadir</Text>
          <Text style={font.small}>Kumpulkan poin dari sekarang. Lihat cara poin dihitung.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.goldDark} />
      </Card>

      {/* Edukasi */}
      <SectionTitle title="Tips hari ini" action="Cara kerja mesin" onAction={() => router.push('/how-it-works')} />
      <Card style={{ flexDirection: 'row' }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={tip.icon} size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1, marginLeft: space.md }}>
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
