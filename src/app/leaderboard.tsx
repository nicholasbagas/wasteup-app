import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Segmented } from '@/components/Brand';
import { Banner, Card, Empty, Screen, SectionTitle, SkeletonList, Stat, TopBar } from '@/components/ui';
import { computeBadges, type Badge } from '@/lib/badges';
import { fmtDec, fmtInt, fmtWeight } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { LeaderboardData, LeaderPeriod, LeaderRow } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

/**
 * Langkah 6 alur WasteUp ("Umpan balik: riwayat, dampak, papan peringkat").
 * Semua angka dari RPC leaderboard di server: hanya setoran yang diterima mesin dan penjemputan
 * yang beratnya sudah diverifikasi petugas. Peringkat = jumlah botol, bukan poin.
 */
const MEDAL = ['#E8B43A', '#C9D1D6', '#C98A4B'];

export default function Leaderboard() {
  const [period, setPeriod] = useState<LeaderPeriod>('month');
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [badges, setBadges] = useState<Badge[] | null>(null);
  const uid = useAuth((s) => s.session?.user.id);

  const load = useCallback(async (p: LeaderPeriod) => {
    setErr(null);
    const [{ data: d, error }, { data: deps }, { count }] = await Promise.all([
      supabase.rpc('leaderboard', { p_period: p }),
      // Lencana: hanya data milik sendiri (filter user_id juga untuk akun admin yang bisa membaca semua baris).
      supabase.from('deposits').select('created_at').eq('user_id', uid ?? '').eq('accepted', true).limit(5000),
      supabase.from('redemptions').select('id', { count: 'exact', head: true }).eq('user_id', uid ?? '').eq('status', 'completed'),
    ]);
    if (error) setErr(error.message); else setData(d as LeaderboardData);
    setBadges(computeBadges({ acceptedDeposits: (deps as { created_at: string }[]) ?? [], completedRedemptions: count ?? 0 }));
  }, [uid]);
  useFocusEffect(useCallback(() => { load(period); }, [load, period]));

  const pick = (p: LeaderPeriod) => { if (p !== period) { setData(null); setPeriod(p); } };
  const label = period === 'month' ? 'bulan ini' : 'sepanjang waktu';
  const pickupKg = Number(data?.impact.pickup_kg ?? 0);

  return (
    <Screen onRefresh={() => load(period)}>
      <TopBar title="Peringkat & Dampak" />
      <Segmented items={[{ k: 'month', label: 'Bulan ini' }, { k: 'all', label: 'Sepanjang waktu' }]} value={period} onChange={pick} />
      {err ? <View style={{ marginTop: space.md }}><Banner tone="danger" icon="alert" text={err} /></View> : null}

      {/* Dampak pribadi */}
      <SectionTitle title={`Dampakmu ${label}`} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat icon="water" label="Botol diterima" value={data ? fmtInt(data.impact.bottles) : '–'} />
        <Stat icon="barbell" label="Berat lewat mesin" value={data ? fmtWeight(data.impact.machine_weight_g) : '–'} />
        <Stat icon="car" label="Dijemput" value={data ? `${fmtDec(pickupKg)} kg` : '–'} />
      </View>
      <Text style={[font.tiny, { marginTop: 6 }]}>
        Botol yang diterima mesin sudah terpilah dan dikumpulkan terpisah dari sampah campuran. Berat penjemputan dihitung setelah ditimbang petugas.
      </Text>

      {/* Posisi saya */}
      {data ? (
        data.me.show ? (
          <Card style={{ marginTop: space.lg, flexDirection: 'row', alignItems: 'center', borderColor: colors.gold }}>
            <Ionicons name="trophy" size={26} color={colors.gold} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '800' }]}>
                {data.me.rank ? `Peringkatmu #${data.me.rank}` : 'Belum ada peringkat'}
              </Text>
              <Text style={font.small}>
                {data.me.rank ? `${fmtInt(data.me.bottles)} botol ${label}` : `Setor botol ${label} supaya namamu muncul di sini.`}
              </Text>
            </View>
          </Card>
        ) : (
          <View style={{ marginTop: space.lg }}>
            <Banner tone="info" icon="eye-off" text={`Namamu disembunyikan dari papan peringkat.${data.me.rank ? ` Seandainya tampil, kamu di posisi #${data.me.rank}.` : ''} Ubah di Pengaturan.`} />
          </View>
        )
      ) : null}

      {/* Lencana pencapaian (prinsip "Pengakuan sosial") */}
      <SectionTitle title="Lencanamu" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {badges === null ? <SkeletonList rows={1} /> : badges.map((b) => <BadgeTile key={b.key} b={b} />)}
      </View>
      <Text style={[font.tiny, { marginTop: 6 }]}>Lencana hanya penghargaan, tidak menambah poin. Dihitung dari botol yang diterima mesin dan penukaran yang sudah selesai.</Text>

      {/* Papan peringkat */}
      <SectionTitle title="Papan peringkat" action="Pengaturan" onAction={() => router.push('/settings')} />
      <Card style={{ paddingVertical: space.xs }}>
        {data === null && !err ? <SkeletonList rows={3} /> : data && data.top.length ? data.top.map((r) => <LeaderItem key={`${r.rank}-${r.name}-${r.bottles}`} r={r} />) : (
          <Empty icon="trophy-outline" title="Belum ada setoran" text={`Jadilah yang pertama menyetor botol ${label}.`} />
        )}
      </Card>
      <Text style={[font.tiny, { marginTop: 6 }]}>
        Diurutkan dari jumlah botol yang diterima mesin (berat sebagai penentu bila sama), dihitung di server. Nama tampil singkat, tanpa email atau nomor HP.
      </Text>

      {/* Komunitas */}
      <SectionTitle title={`Komunitas WasteUp ${label}`} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat icon="people" label="Penyetor" value={data ? fmtInt(data.community.contributors) : '–'} />
        <Stat icon="water" label="Botol" value={data ? fmtInt(data.community.bottles) : '–'} />
        <Stat icon="leaf" label="Total terpilah" value={data ? `${fmtDec(Number(data.community.machine_weight_g) / 1000 + Number(data.community.pickup_kg))} kg` : '–'} />
      </View>
      <Text style={[font.tiny, { marginTop: 6 }]}>Total terpilah = berat botol lewat mesin + berat penjemputan yang sudah diverifikasi.</Text>
    </Screen>
  );
}

function LeaderItem({ r }: { r: LeaderRow }) {
  const medal = r.rank <= 3 ? MEDAL[r.rank - 1] : null;
  return (
    <View accessible accessibilityLabel={`Peringkat ${r.rank}, ${r.name}${r.me ? ' (kamu)' : ''}, ${r.bottles} botol`}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: space.xs, borderRadius: radius.md, backgroundColor: r.me ? colors.goldBg : 'transparent' }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: medal ?? colors.mint }}>
        <Text style={{ color: medal ? '#1B1405' : colors.text, fontWeight: '800' }}>{r.rank}</Text>
      </View>
      <Text style={[font.body, { flex: 1, marginLeft: space.md, fontWeight: r.me ? '800' : '600' }]} numberOfLines={1}>
        {r.name}{r.me ? ' (kamu)' : ''}
      </Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>{fmtInt(r.bottles)} botol</Text>
        <Text style={font.tiny}>{fmtWeight(r.weight_g)}</Text>
      </View>
    </View>
  );
}

function BadgeTile({ b }: { b: Badge }) {
  return (
    <View accessible accessibilityLabel={`Lencana ${b.title}, ${b.earned ? 'sudah didapat' : `belum, ${b.progressText}`}. ${b.desc}`}
      style={{ width: '48.5%', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: b.earned ? colors.gold : colors.border, padding: space.md, opacity: b.earned ? 1 : 0.8 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: b.earned ? colors.goldBg : colors.mint }}>
        <Ionicons name={(b.earned ? b.icon : 'lock-closed') as React.ComponentProps<typeof Ionicons>['name']} size={20} color={b.earned ? colors.gold : colors.textFaint} />
      </View>
      <Text style={[font.body, { fontWeight: '800', marginTop: 8 }]}>{b.title}</Text>
      <Text style={[font.tiny, { lineHeight: 16 }]}>{b.desc}</Text>
      {!b.earned ? (
        <View style={{ marginTop: 8 }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(b.progress * 100)}%`, height: 6, backgroundColor: colors.secondary }} />
          </View>
          <Text style={[font.tiny, { marginTop: 4 }]}>{b.progressText}</Text>
        </View>
      ) : <Text style={{ color: colors.gold, fontWeight: '800', fontSize: 12, marginTop: 8 }}>✓ Didapat</Text>}
    </View>
  );
}
