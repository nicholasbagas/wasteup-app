import { Ionicons } from '@expo/vector-icons';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, View } from 'react-native';
import { FONT, Text } from '@/components/AppText';
import { DepositRow } from '@/components/DepositRow';
import { PointsToast } from '@/components/PointsToast';
import { SuccessHero } from '@/components/SuccessHero';
import { Banner, Button, Card, Empty, Loading, Pill, Screen, SectionTitle, TopBar } from '@/components/ui';
import { callApi } from '@/lib/api';
import { fmtDateTime, fmtDuration, fmtInt, fmtVolume, fmtWeight } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Deposit, Machine, SessionRow } from '@/lib/types';
import { displayName, useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { colors, font, radius, space } from '@/theme';

type Sync = 'connecting' | 'live' | 'offline';

export default function ActiveSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useAuth((s) => s.profile);
  const notify = usePrefs((s) => s.notifyDeposits);
  const [session, setSession] = useState<SessionRow | null>(null);
  const [machine, setMachine] = useState<Machine | null>(null);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [sync, setSync] = useState<Sync>('connecting');
  const [toast, setToast] = useState<{ key: string; points: number; accepted: boolean; reason?: string | null } | null>(null);
  const [ending, setEnding] = useState(false);
  const [, tick] = useState(0);
  const seen = useRef<Set<string> | null>(null);
  const pulse = useRef(new Animated.Value(1)).current;

  const load = useCallback(async () => {
    const [{ data: s }, { data: d }] = await Promise.all([
      supabase.from('sessions').select('*').eq('id', id).maybeSingle(),
      supabase.from('deposits').select('*, products(product_name)').eq('session_id', id).order('created_at', { ascending: false }),
    ]);
    if (s) {
      setSession(s as SessionRow);
      const { data: m } = await supabase.from('machine_map').select('*').eq('id', (s as SessionRow).machine_id).maybeSingle();
      if (m) setMachine(m as Machine);
      else {
        const { data: m2 } = await supabase.from('machines').select('*').eq('id', (s as SessionRow).machine_id).maybeSingle();
        setMachine((m2 as Machine) ?? null);
      }
    }
    const list = (d as Deposit[]) ?? [];
    // Animasi hanya untuk setoran BARU yang sudah tercatat di server (dedup per id).
    if (seen.current) {
      const fresh = list.filter((x) => !seen.current!.has(x.id));
      const newest = fresh[0];
      if (newest) {
        setToast({ key: newest.id, points: newest.points, accepted: newest.accepted, reason: newest.rejection_reason });
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.12, duration: 160, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 220, useNativeDriver: true }),
        ]).start();
      }
    }
    seen.current = new Set(list.map((x) => x.id));
    setDeposits(list);
  }, [id]);

  useEffect(() => {
    load();
    let ch: RealtimeChannel | null = supabase
      .channel(`session-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'deposits', filter: `session_id=eq.${id}` }, () => load())
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sessions', filter: `id=eq.${id}` }, () => load())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { setSync('live'); load(); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setSync('offline');
      });
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => { clearInterval(timer); if (ch) supabase.removeChannel(ch); ch = null; };
  }, [id]);

  // Cadangan bila realtime putus: tarik data tiap 5 dtk selama sesi hidup.
  useEffect(() => {
    if (sync !== 'offline' || !session || !['pending', 'active'].includes(session.session_status)) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [sync, session?.session_status]);

  const end = () => {
    Alert.alert('Akhiri sesi?', 'Mesin akan berhenti menerima botol untuk akunmu.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Akhiri', style: 'destructive', onPress: async () => {
          setEnding(true);
          const r = await callApi('/app/sessions/end', { session_id: id });
          setEnding(false);
          if (!r.ok) Alert.alert('Gagal', r.message ?? 'Tidak bisa mengakhiri sesi.');
          await load();
        },
      },
    ]);
  };

  if (!session) return <Screen><TopBar title="Sesi" /><Loading /></Screen>;

  const live = session.session_status === 'pending' || session.session_status === 'active';
  const online = machine?.is_online ?? (machine?.last_seen_at ? Date.now() - new Date(machine.last_seen_at).getTime() < 120000 : false);
  const accepted = deposits.filter((d) => d.accepted).length;
  const success = session.session_status === 'ended' && session.total_points > 0;

  if (!live) {
    return (
      <Screen>
        {success ? (
          <SuccessHero
            title="Transaksi Berhasil!"
            lead="Kamu mendapatkan"
            points={session.total_points}
            rows={[
              ['Tanggal', fmtDateTime(session.ended_at ?? session.last_activity_at)],
              ['Lokasi', machine?.location || machine?.machine_name || '-'],
              ['Jenis botol', bottleKinds(deposits)],
              ['Jumlah', `${fmtInt(session.total_bottles)} botol diterima${session.total_rejected ? ` · ${fmtInt(session.total_rejected)} ditolak` : ''}`],
              ['Berat', fmtWeight(session.total_weight)],
            ]}
            status={{ label: 'Berhasil', tone: 'green' }}
            note="Poin dihitung dan dikonfirmasi oleh server WasteUp."
            primary="Lihat Riwayat"
            onPrimary={() => {
              const ok = deposits.filter((d) => d.accepted);
              if (ok.length === 1) router.push({ pathname: '/transaction/[id]', params: { id: ok[0].id } });
              else router.push('/history');
            }}
            onHome={() => router.replace('/home')}
          />
        ) : (
          <>
            <TopBar title="Ringkasan penyetoran" onBack={() => router.replace('/home')} />
            <Card style={{ alignItems: 'center' }}>
              <Ionicons name={session.session_status === 'expired' ? 'time-outline' : 'flag-outline'} size={40} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, fontWeight: '700', marginTop: 8 }}>{session.session_status === 'expired' ? 'SESI KEDALUWARSA' : 'SESI SELESAI'}</Text>
              <Text style={{ color: colors.text, fontSize: 32, fontWeight: '800' }}>+{fmtInt(session.total_points)} Poin</Text>
              <Text style={font.small}>Tidak ada botol yang diterima di sesi ini.</Text>
            </Card>
          </>
        )}
        {session.session_status === 'expired' ? (
          <Banner tone="warning" icon="time" text="Mesin tidak mengambil sesi dalam 90 detik (mungkin offline). Tidak ada botol yang tercatat. Coba pindai lagi." />
        ) : null}
        <Card style={{ marginTop: space.md }}>
          <SumRow icon="water" label="Botol diterima" value={fmtInt(session.total_bottles)} />
          <SumRow icon="close-circle" label="Botol ditolak" value={fmtInt(session.total_rejected)} />
          <SumRow icon="barbell" label="Total berat" value={fmtWeight(session.total_weight)} />
          <SumRow icon="beaker" label="Total volume" value={fmtVolume(session.total_volume)} />
          <SumRow icon="time" label="Durasi" value={fmtDuration(session.activated_at ?? session.started_at, session.ended_at)} />
          <SumRow icon="hardware-chip" label="Mesin" value={machine?.machine_name ?? '-'} />
        </Card>
        <SectionTitle title="Rincian sesi" />
        <Card>
          {deposits.length ? deposits.map((d) => (
            <DepositRow key={d.id} d={{ ...d, product_name: d.products?.product_name }} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: d.id } })} />
          )) : <Empty icon="water-outline" title="Tidak ada botol" />}
        </Card>
        {!success ? <Button title="Kembali ke Beranda" variant="ghost" onPress={() => router.replace('/home')} style={{ marginTop: space.lg }} /> : null}
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <TopBar title="Sesi penyetoran" onBack={() => router.replace('/home')} right={<Pill label={online ? 'Mesin online' : 'Mesin offline'} tone={online ? 'green' : 'red'} icon="radio" />} />
        {sync !== 'live' ? (
          <Banner tone="warning" icon="sync" text={sync === 'connecting' ? 'Menghubungkan realtime…' : 'Menunggu sinkronisasi. Koneksi realtime terputus; poin baru dianggap final setelah server mengonfirmasi.'} />
        ) : null}
        <Card style={{ backgroundColor: colors.cardHi, borderColor: colors.borderHi }}>
          <Text style={{ color: colors.secondary, fontWeight: '800', letterSpacing: 1 }}>
            {session.session_status === 'pending' ? 'MENUNGGU MESIN…' : 'PENYETORAN BERLANGSUNG'}
          </Text>
          <Text style={{ color: colors.white, fontSize: 20, fontWeight: '800', marginTop: 4 }}>{displayName(profile)}</Text>
          <Text style={{ color: colors.textMuted }}>{machine?.machine_name ?? 'Mesin WasteUp'} · {machine?.machine_code}</Text>
          {machine?.location ? <Text style={{ color: colors.textFaint, fontSize: 12 }}>{machine.location}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: space.lg }}>
            <Animated.Text style={{ color: colors.gold, fontSize: 48, fontFamily: FONT.extrabold, transform: [{ scale: pulse }] }}>{fmtInt(session.total_points)}</Animated.Text>
            <Text style={{ color: colors.white, fontSize: 16, fontWeight: '700', marginLeft: 6, marginBottom: 10 }}>poin sesi ini</Text>
          </View>
          <Text style={{ color: colors.textFaint, fontSize: 12 }}>Poin dihitung dan dikonfirmasi oleh server WasteUp.</Text>
        </Card>
        {session.session_status === 'pending' ? (
          <Banner tone="info" icon="hourglass" text="Server sudah membuat sesi. Menunggu mesin mengambilnya (biasanya beberapa detik). Layar mesin akan menyapamu." />
        ) : (
          <Banner tone="success" icon="checkmark-circle" text="Mesin SIAP DIGUNAKAN. Masukkan botol plastik satu per satu: rebah, bagian bawah dulu, barcode menghadap ke atas." />
        )}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <MiniStat label="Botol diterima" value={fmtInt(session.total_bottles)} />
          <MiniStat label="Total berat" value={fmtWeight(session.total_weight)} />
          <MiniStat label="Total volume" value={fmtVolume(session.total_volume)} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
          <MiniStat label="Ditolak" value={fmtInt(session.total_rejected)} />
          <MiniStat label="Waktu sesi" value={fmtDuration(session.activated_at ?? session.started_at)} />
          <MiniStat label="Sisa kuota" value={`${Math.max(0, 50 - accepted)} botol`} />
        </View>
        <SectionTitle title="Riwayat terbaru" />
        <Card>
          {deposits.length ? deposits.slice(0, 20).map((d) => <DepositRow key={d.id} d={{ ...d, product_name: d.products?.product_name }} compact />) : (
            <Empty icon="water-outline" title="Belum ada botol" text="Botol yang diperiksa mesin akan langsung muncul di sini." />
          )}
        </Card>
        <Text style={[font.tiny, { marginTop: space.md, textAlign: 'center' }]}>Sesi berakhir otomatis setelah 60 detik tanpa botol · maksimal 50 botol per sesi.</Text>
        <Button title="Akhiri sesi" variant="danger" icon="stop-circle" onPress={end} loading={ending} style={{ marginTop: space.lg }} />
      </Screen>
      <PointsToast event={notify ? toast : null} />
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.md }}>
      <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={font.tiny}>{label}</Text>
    </View>
  );
}

function SumRow({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
      <Ionicons name={icon} size={18} color={colors.secondary} />
      <Text style={[font.body, { flex: 1, marginLeft: 10 }]}>{label}</Text>
      <Text style={[font.body, { fontWeight: '800' }]}>{value}</Text>
    </View>
  );
}

/** "PET 600ml" untuk satu jenis, "PET 600ml +2 jenis lain" bila campuran. */
function bottleKinds(list: Deposit[]): string {
  const kinds = Array.from(new Set(list.filter((d) => d.accepted).map((d) => `${d.material && d.material !== 'UNKNOWN' ? d.material + ' ' : ''}${fmtVolume(d.volume_ml)}`)));
  if (!kinds.length) return '-';
  return kinds.length === 1 ? kinds[0] : `${kinds[0]} +${kinds.length - 1} jenis lain`;
}
