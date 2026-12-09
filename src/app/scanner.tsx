import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { currentWindow, parseWasteUpQr } from '@shared/qrformat';
import { UI_PREVIEW } from '@/lib/config';
import { callApi } from '@/lib/api';
import { useAuth, firstName } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

type Phase =
  | { k: 'scan' }
  | { k: 'busy'; text: string }
  | { k: 'error'; title: string; text: string; sessionId?: string }
  | { k: 'connected'; sessionId: string; machineName: string; machineCode: string; location: string; resumed: boolean };

const ERR_TITLE: Record<string, string> = {
  INVALID_QR: 'QR tidak dikenal', WRONG_QR_TYPE: 'Jenis QR berbeda', QR_EXPIRED: 'QR kedaluwarsa', QR_USED: 'QR sudah dipakai',
  UNKNOWN_MACHINE: 'Mesin tidak terdaftar', MACHINE_BUSY: 'Mesin sedang dipakai', MACHINE_FULL: 'Tong penuh',
  MACHINE_OFFLINE: 'Mesin offline', MACHINE_UNAVAILABLE: 'Mesin tidak beroperasi', ACTIVE_SESSION_ELSEWHERE: 'Masih ada sesi aktif',
  CLAIM_EXPIRED: 'QR klaim kedaluwarsa', ALREADY_CLAIMED: 'Sudah diklaim', NETWORK: 'Tidak ada koneksi', NOT_CONFIGURED: 'Server belum diatur',
};

export default function Scanner() {
  const [perm, requestPerm] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [phase, setPhase] = useState<Phase>({ k: 'scan' });
  const lock = useRef(false);
  const profile = useAuth((s) => s.profile);

  const fail = (code: string | undefined, text: string, sessionId?: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    setPhase({ k: 'error', title: ERR_TITLE[code ?? ''] ?? 'Gagal', text, sessionId });
  };

  const onScan = async ({ data }: BarcodeScanningResult) => {
    if (lock.current) return;
    lock.current = true;
    const qr = parseWasteUpQr(data);
    if (!qr) {
      // Jangan menerima QR sembarangan: tidak ada request ke server untuk QR asing.
      fail('INVALID_QR', 'Ini bukan QR mesin WasteUp. Arahkan kamera ke QR pada layar LCD mesin.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (qr.kind === 'session') {
      setPhase({ k: 'busy', text: `Menghubungkan ke ${qr.machineCode}…` });
      const r = await callApi('/app/sessions', { qr: qr.raw });
      if (!r.ok) {
        return fail(r.code, r.message ?? 'Tidak bisa memulai sesi.', r.code === 'ACTIVE_SESSION_ELSEWHERE' ? r.data?.session_id : undefined);
      }
      const d = r.data;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPhase({
        k: 'connected', sessionId: d.session_id, resumed: !!d.resumed,
        machineName: d.machine?.name ?? qr.machineCode, machineCode: d.machine?.code ?? qr.machineCode, location: d.machine?.location ?? '',
      });
      setTimeout(() => router.replace({ pathname: '/session/[id]', params: { id: d.session_id } }), 1800);
    } else {
      setPhase({ k: 'busy', text: 'Memverifikasi QR klaim…' });
      const r = await callApi('/app/claims', { qr: qr.raw });
      if (!r.ok) return fail(r.code, r.message ?? 'Klaim gagal.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace({
        pathname: '/claim-result',
        params: { points: String(r.data.points), bottles: String(r.data.bottles), sync: r.data.awaiting_sync ? '1' : '0', machine: r.data.machine?.name ?? '' },
      });
    }
  };

  const retry = () => { lock.current = false; setPhase({ k: 'scan' }); };

  if (!UI_PREVIEW && !perm) return <View style={{ flex: 1, backgroundColor: colors.black }} />;
  if (!UI_PREVIEW && perm && !perm.granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.white, padding: space.xl, justifyContent: 'center' }}>
        <Ionicons name="camera-outline" size={64} color={colors.primary} style={{ alignSelf: 'center' }} />
        <Text style={[font.h2, { textAlign: 'center', marginTop: space.lg }]}>Izinkan kamera</Text>
        <Text style={[font.small, { textAlign: 'center', marginVertical: space.lg }]}>Kamera dipakai hanya untuk memindai QR Code di layar mesin WasteUp.</Text>
        {perm.canAskAgain ? (
          <Button title="Izinkan kamera" onPress={requestPerm} big />
        ) : (
          <Button title="Buka pengaturan" onPress={() => Linking.openSettings()} big />
        )}
        <Button title="Kembali" variant="ghost" onPress={() => router.back()} style={{ marginTop: space.md }} />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.black }}>
      {UI_PREVIEW ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1B2420' }]} />
      ) : (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={phase.k === 'scan' ? onScan : undefined}
        />
      )}
      <SafeAreaView style={{ flex: 1 }}>
        <View style={st.top}>
          <Pressable onPress={() => router.back()} style={st.round} accessibilityLabel="Tutup"><Ionicons name="close" size={24} color="#fff" /></Pressable>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>Scan QR Mesin</Text>
          <Pressable onPress={() => setTorch((t) => !t)} style={[st.round, torch && { backgroundColor: colors.secondary }]} accessibilityLabel="Senter">
            <Ionicons name={torch ? 'flash' : 'flash-outline'} size={22} color="#fff" />
          </Pressable>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={st.frame}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[st.corner, st[c]]} />)}
          </View>
          <Text style={st.hint}>Arahkan kamera ke QR Code pada LCD mesin.{'\n'}QR berganti setiap 30 detik.</Text>
        </View>
        <View style={st.sheet}>
          {phase.k === 'scan' && (
            <Text style={[font.small, { textAlign: 'center' }]}>
              Pindai <Text style={{ fontWeight: '700' }}>QR sesi</Text> untuk memulai penyetoran, atau <Text style={{ fontWeight: '700' }}>QR klaim</Text> yang muncul setelah sesi tanpa aplikasi.
            </Text>
          )}
          {phase.k === 'scan' && UI_PREVIEW ? (
            <View style={{ marginTop: space.md, gap: space.sm }}>
              <Text style={[font.tiny, { textAlign: 'center' }]}>Pratinjau web tanpa kamera: pilih QR contoh untuk disimulasikan.</Text>
              <Button title="Simulasikan QR sesi mesin" icon="qr-code-outline"
                onPress={() => onScan({ data: `WU1.S.WST-SBY-0001.${currentWindow()}.${'0'.repeat(32)}` } as BarcodeScanningResult)} />
              <Button title="Simulasikan QR klaim" icon="ticket-outline" variant="secondary"
                onPress={() => onScan({ data: `WU1.C.WST-SBY-0001.PRVW0001.${Math.floor(Date.now() / 1000) + 120}.${'0'.repeat(32)}` } as BarcodeScanningResult)} />
            </View>
          ) : null}
          {phase.k === 'busy' && (
            <View style={{ alignItems: 'center' }}>
              <ActivityIndicator color={colors.primary} size="large" />
              <Text style={[font.body, { marginTop: space.sm }]}>{phase.text}</Text>
              <Text style={font.tiny}>Menunggu konfirmasi server…</Text>
            </View>
          )}
          {phase.k === 'error' && (
            <View>
              <Text style={[font.h3, { color: colors.danger }]}>{phase.title}</Text>
              <Text style={[font.small, { marginVertical: space.sm }]}>{phase.text}</Text>
              {phase.sessionId ? (
                <Button title="Buka sesi aktif" icon="open-outline" variant="secondary" style={{ marginBottom: space.sm }}
                  onPress={() => router.replace({ pathname: '/session/[id]', params: { id: phase.sessionId! } })} />
              ) : null}
              <Button title="Pindai lagi" icon="refresh" onPress={retry} />
            </View>
          )}
          {phase.k === 'connected' && (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="checkmark-circle" size={28} color={colors.primary} />
                <Text style={[font.h3, { marginLeft: 8, color: colors.primary }]}>{phase.resumed ? 'Melanjutkan sesi' : 'Berhasil terhubung!'}</Text>
              </View>
              <Text style={[font.h2, { marginTop: space.sm }]}>Halo, {firstName(profile)}!</Text>
              <Text style={font.body}>Mesin: <Text style={{ fontWeight: '700' }}>{phase.machineName}</Text></Text>
              <Text style={font.small}>{phase.machineCode}{phase.location ? ` · ${phase.location}` : ''}</Text>
              <Text style={[font.body, { marginTop: 6 }]}>Status: <Text style={{ fontWeight: '800', color: colors.primary }}>MENUNGGU MESIN SIAP</Text></Text>
              <Text style={[font.small, { marginTop: 6 }]}>Silakan masukkan botol plastik satu per satu setelah layar mesin menyapamu.</Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const C = 34;
const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 250, height: 250 },
  corner: { position: 'absolute', width: C, height: C, borderColor: colors.secondary },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 16 },
  hint: { color: '#fff', textAlign: 'center', marginTop: space.xl, fontWeight: '600', textShadowColor: '#000', textShadowRadius: 6 },
  sheet: { backgroundColor: colors.white, margin: space.lg, borderRadius: radius.xl, padding: space.lg, minHeight: 110, justifyContent: 'center' },
});
