import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BinIllustration } from '@/components/BinIllustration';
import { DepositRow } from '@/components/DepositRow';
import { PointsToast } from '@/components/PointsToast';
import { QrSvg } from '@/components/QrSvg';
import { Banner, Button, Card, Empty, Screen, SectionTitle, TopBar } from '@/components/ui';
import { fmtDuration, fmtInt, fmtWeight } from '@/lib/format';
import { currentWindow } from '@shared/qrformat';
import { DEMO_MACHINE, DEMO_SCENARIOS, useDemo } from '@/store/demo';
import { colors, font, radius, space } from '@/theme';

function DemoLabel() {
  return (
    <View style={{ backgroundColor: colors.demo, borderRadius: radius.md, padding: space.md, marginBottom: space.md, flexDirection: 'row', alignItems: 'center' }}>
      <Ionicons name="flask" size={20} color={colors.white} />
      <Text style={{ color: colors.white, fontWeight: '900', marginLeft: 8, flex: 1 }}>DEMO — SIMULASI, BUKAN MESIN FISIK</Text>
    </View>
  );
}

export default function Demo() {
  const demo = useDemo();
  const [win, setWin] = useState(currentWindow());
  const [, tick] = useState(0);
  const [toast, setToast] = useState<{ key: string; points: number; accepted: boolean; reason?: string | null } | null>(null);

  useEffect(() => {
    const t = setInterval(() => { setWin(currentWindow()); tick((n) => n + 1); }, 1000);
    return () => clearInterval(t);
  }, []);

  const sess = demo.session;
  const live = sess && !sess.endedAt;
  const secondsLeft = 30 - (Math.floor(Date.now() / 1000) % 30);
  // QR demo memakai awalan DEMO sehingga TIDAK PERNAH diterima server produksi.
  const demoQr = `DEMO.S.${DEMO_MACHINE.code}.${win}`;
  const pts = sess ? sess.deposits.reduce((a, d) => a + d.points, 0) : 0;
  const accepted = sess ? sess.deposits.filter((d) => d.accepted) : [];

  return (
    <View style={{ flex: 1 }}>
      <Screen bg={colors.demoBg}>
        <TopBar title="Mode Demo" />
        <DemoLabel />
        <Text style={[font.small, { marginBottom: space.md }]}>
          Simulasi ini berjalan sepenuhnya di HP kamu dan memakai rumus poin yang sama dengan server. Saldo demo terpisah dan tidak pernah masuk ke saldo WasteUp asli.
        </Text>

        <Card style={{ alignItems: 'center' }}>
          <Text style={[font.h3, { marginBottom: 4 }]}>{DEMO_MACHINE.name}</Text>
          <Text style={font.tiny}>{DEMO_MACHINE.code} · {DEMO_MACHINE.location}</Text>
          {!live ? (
            <>
              <View style={{ marginVertical: space.md, padding: 8, backgroundColor: colors.black, borderRadius: radius.md }}>
                <View style={{ backgroundColor: colors.surface, padding: 6, borderRadius: 6 }}>
                  <QrSvg value={demoQr} size={150} />
                </View>
                <Text style={{ color: colors.white, textAlign: 'center', marginTop: 6, fontSize: 12 }}>QR demo berganti dalam {secondsLeft} dtk</Text>
              </View>
              <Text style={[font.tiny, { textAlign: 'center', marginBottom: space.md }]}>QR ini hanya untuk simulasi. Scanner asli menolaknya karena bukan QR mesin terdaftar.</Text>
              <Button title="Simulasikan scan QR mesin demo" icon="scan" onPress={() => demo.startSession()} />
            </>
          ) : (
            <>
              <BinIllustration width={190} active />
              <Text style={{ color: colors.info, fontWeight: '800', marginTop: space.sm }}>LCD: "Halo! Silakan masukkan botol."</Text>
            </>
          )}
        </Card>

        {sess ? (
          <>
            <SectionTitle title={live ? 'PENYETORAN BERLANGSUNG (DEMO)' : 'Ringkasan sesi demo'} />
            <Card style={{ backgroundColor: colors.demo }}>
              <Text style={{ color: '#E9DDF7', fontWeight: '700' }}>Poin sesi (simulasi)</Text>
              <Text style={{ color: colors.white, fontSize: 40, fontWeight: '900' }}>{fmtInt(pts)}</Text>
              <Text style={{ color: '#E9DDF7' }}>
                {accepted.length} botol diterima · {fmtWeight(accepted.reduce((a, d) => a + (d.weight_g ?? 0), 0))} · {fmtDuration(sess.startedAt, sess.endedAt)}
              </Text>
              {sess.binFull ? <Text style={{ color: '#FFD7D2', fontWeight: '700', marginTop: 6 }}>Tong penuh: mesin berhenti menerima botol.</Text> : null}
            </Card>
            {live ? (
              <>
                <SectionTitle title="Masukkan botol (pilih skenario)" />
                {DEMO_SCENARIOS.map((s) => (
                  <Pressable key={s.key} onPress={() => {
                    if (sess.binFull && !s.binFull) {
                      const d = demo.insertBottle({ ...s, input: { ...s.input, device_accepted: false, device_rejection_code: 'BIN_FULL' } });
                      if (d) setToast({ key: d.id, points: d.points, accepted: d.accepted, reason: d.rejection_reason });
                      return;
                    }
                    const d = demo.insertBottle(s);
                    if (d) setToast({ key: d.id, points: d.points, accepted: d.accepted, reason: d.rejection_reason });
                  }}
                    style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, marginBottom: space.sm }, pressed && { opacity: 0.7 }]}>
                    <Ionicons name={s.input.device_accepted ? 'add-circle' : 'alert-circle'} size={22} color={s.input.device_accepted ? colors.primary : colors.danger} />
                    <View style={{ flex: 1, marginLeft: space.md }}>
                      <Text style={[font.body, { fontWeight: '700' }]}>{s.title}</Text>
                      <Text style={font.tiny}>{s.subtitle}</Text>
                    </View>
                  </Pressable>
                ))}
                <Card style={{ padding: space.md, flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
                  <Text style={[font.small, { flex: 1 }]}>Pengali kampanye demo: × {demo.multiplier}</Text>
                  {[1, 1.5, 2].map((m) => (
                    <Pressable key={m} onPress={() => demo.setMultiplier(m)} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, marginLeft: 4, backgroundColor: demo.multiplier === m ? colors.demo : colors.demoBg }}>
                      <Text style={{ color: demo.multiplier === m ? colors.white : colors.demo, fontWeight: '700' }}>×{m}</Text>
                    </Pressable>
                  ))}
                </Card>
                <Button title="Selesaikan sesi demo" variant="danger" icon="stop-circle" onPress={demo.endSession} style={{ marginTop: space.md }} />
              </>
            ) : (
              <Button title="Mulai sesi demo baru" icon="refresh" onPress={() => demo.startSession()} style={{ marginTop: space.md }} />
            )}
            <SectionTitle title="Botol sesi ini" />
            <Card>
              {sess.deposits.length ? sess.deposits.map((d) => <DepositRow key={d.id} d={{ ...d, status: d.accepted ? 'success' : 'rejected' }} compact />) : <Empty icon="water-outline" title="Belum ada botol" />}
            </Card>
          </>
        ) : null}

        <SectionTitle title="Saldo DEMO" />
        <Card>
          <Text style={{ color: colors.demo, fontWeight: '800' }}>SALDO DEMO (bukan saldo asli)</Text>
          <Text style={{ fontSize: 30, fontWeight: '900', color: colors.text }}>{fmtInt(demo.balance)} poin</Text>
          <Text style={font.small}>{fmtInt(demo.totalBottles)} botol · {fmtWeight(demo.totalWeight)}</Text>
          <Button title="Reset data demo" variant="ghost" onPress={() => Alert.alert('Reset demo?', 'Hanya data demo di HP ini yang dihapus.', [{ text: 'Batal' }, { text: 'Reset', style: 'destructive', onPress: demo.reset }])} style={{ marginTop: space.md }} />
        </Card>
        <Banner tone="demo" icon="information-circle" text="Mesin virtual ini tidak terhubung dengan perangkat fisik mana pun." />
        <Button title="Lihat cara kerja mesin" variant="ghost" onPress={() => router.push('/how-it-works')} />
      </Screen>
      <PointsToast event={toast} demo />
    </View>
  );
}
