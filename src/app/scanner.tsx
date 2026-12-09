import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { Button } from '@/components/ui';
import { currentWindow, parseWasteUpQr, type ParsedQr } from '@shared/qrformat';
import { callApi } from '@/lib/api';
import { UI_PREVIEW } from '@/lib/config';
import { useAuth, firstName } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

/**
 * Scan QR — fitur inti. Prinsip:
 * - QR hanya MENGHUBUNGKAN akun ke mesin (QR sesi) atau MENGAMBIL poin sesi tanpa aplikasi (QR klaim).
 *   Memindai QR bukan bukti botol sudah disetor; poin baru masuk setelah mesin mengirim data botol dan server mengonfirmasi.
 * - Setiap state punya penjelasan sebab + langkah berikutnya.
 */
type Step = 'verify' | 'server' | 'session';
type Phase =
  | { k: 'scan' }
  | { k: 'read'; kind: ParsedQr['kind']; machineCode: string }
  | { k: 'busy'; kind: ParsedQr['kind']; machineCode: string; step: Step }
  | { k: 'error'; code: string; title: string; cause: string; action: string; icon: React.ComponentProps<typeof Ionicons>['name']; sessionId?: string; retry?: ParsedQr }
  | { k: 'connected'; sessionId: string; machineName: string; machineCode: string; location: string; resumed: boolean };

const ERR: Record<string, { title: string; cause: string; action: string; icon: React.ComponentProps<typeof Ionicons>['name'] }> = {
  INVALID_QR: { icon: 'help-circle', title: 'QR tidak dikenali', cause: 'Kode ini bukan QR mesin WasteUp.', action: 'Arahkan kamera ke QR yang tampil di layar Smart Lid WasteUp.' },
  WRONG_QR_TYPE: { icon: 'swap-horizontal', title: 'Jenis QR tidak sesuai', cause: 'QR ini bukan untuk langkah yang sedang kamu lakukan.', action: 'Untuk mulai setor, pindai QR sesi di layar mesin. Untuk mengambil poin, pindai QR klaim.' },
  QR_EXPIRED: { icon: 'time', title: 'QR sudah kedaluwarsa', cause: 'QR di layar mesin berganti setiap 30 detik.', action: 'Pindai QR terbaru yang tampil di layar mesin.' },
  QR_USED: { icon: 'lock-closed', title: 'QR sudah dipakai', cause: 'Setiap QR hanya berlaku sekali supaya tidak bisa disalahgunakan.', action: 'Tunggu QR berikutnya muncul di mesin (paling lama 30 detik), lalu pindai lagi.' },
  UNKNOWN_MACHINE: { icon: 'hardware-chip', title: 'Mesin tidak terdaftar', cause: 'Kode mesin pada QR tidak ada di sistem WasteUp.', action: 'Pastikan kamu memindai mesin WasteUp resmi. Hubungi pengelola lokasi bila berulang.' },
  MACHINE_BUSY: { icon: 'people', title: 'Mesin sedang dipakai', cause: 'Ada pengguna lain yang sedang menyetor di mesin ini.', action: 'Tunggu sampai sesinya selesai, lalu pindai QR yang baru.' },
  MACHINE_FULL: { icon: 'trash', title: 'Tong sudah penuh', cause: 'Mesin berhenti menerima botol saat tong hampir penuh.', action: 'Gunakan mesin lain di dekatmu. Petugas akan mengosongkan tong ini.' },
  MACHINE_OFFLINE: { icon: 'cloud-offline', title: 'Mesin sedang offline', cause: 'Mesin tidak terhubung ke server saat ini.', action: 'Coba lagi beberapa saat lagi, atau setor tanpa aplikasi lalu klaim poinnya nanti.' },
  MACHINE_UNAVAILABLE: { icon: 'construct', title: 'Mesin sedang tidak beroperasi', cause: 'Mesin dalam perawatan atau dinonaktifkan pengelola.', action: 'Gunakan mesin lain. Lihat daftar di menu Lokasi mesin.' },
  ACTIVE_SESSION_ELSEWHERE: { icon: 'radio', title: 'Masih ada sesi aktif', cause: 'Akunmu masih tersambung ke mesin lain.', action: 'Buka sesi tersebut dan akhiri dulu, lalu pindai lagi.' },
  CLAIM_EXPIRED: { icon: 'time', title: 'QR klaim kedaluwarsa', cause: 'QR klaim hanya berlaku 2 menit setelah sesi selesai.', action: 'Poin sesi ini tidak bisa diklaim lagi. Lain kali, scan QR sesi sebelum memasukkan botol.' },
  ALREADY_CLAIMED: { icon: 'copy', title: 'Poin sudah diklaim', cause: 'Sesi ini sudah pernah diklaim. Klaim ganda otomatis ditolak.', action: 'Cek Poin saya. Bila poinnya tidak ada di akunmu, hubungi bantuan.' },
  NETWORK: { icon: 'wifi', title: 'Koneksi bermasalah', cause: 'HP tidak bisa menghubungi server WasteUp.', action: 'Periksa koneksi internet, lalu coba lagi. Belum ada yang tercatat.' },
  NOT_CONFIGURED: { icon: 'settings', title: 'Server belum diatur', cause: 'Aplikasi ini belum terhubung ke server WasteUp.', action: 'Gunakan Mode Demo untuk mencoba alurnya.' },
};
const FAIL = { icon: 'close-circle' as const, title: 'Transaksi gagal', cause: 'Server tidak dapat memproses permintaan ini.', action: 'Coba lagi. Bila berulang, hubungi bantuan.' };

const STEPS: { k: Step; label: string }[] = [
  { k: 'verify', label: 'Membaca QR' },
  { k: 'server', label: 'Memverifikasi ke server' },
  { k: 'session', label: 'Menyiapkan sesi' },
];

export default function Scanner() {
  const [perm, requestPerm] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [help, setHelp] = useState(false);
  const [phase, setPhase] = useState<Phase>({ k: 'scan' });
  const lock = useRef(false);
  const profile = useAuth((s) => s.profile);

  const fail = (code: string | undefined, sessionId?: string, retry?: ParsedQr) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    const e = ERR[code ?? ''] ?? FAIL;
    setPhase({ k: 'error', code: code ?? 'FAILED', ...e, sessionId, retry: code === 'NETWORK' ? retry : undefined });
  };

  const submit = async (qr: ParsedQr) => {
    setPhase({ k: 'busy', kind: qr.kind, machineCode: qr.machineCode, step: 'server' });
    if (qr.kind === 'session') {
      const r = await callApi('/app/sessions', { qr: qr.raw });
      if (!r.ok) return fail(r.code, r.code === 'ACTIVE_SESSION_ELSEWHERE' ? r.data?.session_id : undefined, qr);
      setPhase({ k: 'busy', kind: qr.kind, machineCode: qr.machineCode, step: 'session' });
      const d = r.data;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPhase({
        k: 'connected', sessionId: d.session_id, resumed: !!d.resumed,
        machineName: d.machine?.name ?? qr.machineCode, machineCode: d.machine?.code ?? qr.machineCode, location: d.machine?.location ?? '',
      });
      setTimeout(() => router.replace({ pathname: '/session/[id]', params: { id: d.session_id } }), 2200);
    } else {
      const r = await callApi('/app/claims', { qr: qr.raw });
      if (!r.ok) return fail(r.code, undefined, qr);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace({
        pathname: '/claim-result',
        params: { points: String(r.data.points), bottles: String(r.data.bottles), sync: r.data.awaiting_sync ? '1' : '0', machine: r.data.machine?.name ?? '' },
      });
    }
  };

  const onScan = ({ data }: BarcodeScanningResult) => {
    if (lock.current) return;
    lock.current = true;
    const qr = parseWasteUpQr(data);
    // QR asing ditolak di HP tanpa request ke server.
    if (!qr) return fail('INVALID_QR');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setPhase({ k: 'read', kind: qr.kind, machineCode: qr.machineCode });
    setTimeout(() => submit(qr), 450); // jeda singkat agar "QR terbaca" sempat terlihat
  };

  const retry = () => { lock.current = false; setPhase({ k: 'scan' }); };

  if (!UI_PREVIEW && !perm) return <View style={{ flex: 1, backgroundColor: colors.black }} />;
  if (!UI_PREVIEW && perm && !perm.granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.white, padding: space.xl, justifyContent: 'center' }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
          <Ionicons name="camera-outline" size={48} color={colors.primary} />
        </View>
        <Text style={[font.h2, { textAlign: 'center', marginTop: space.lg }]}>Izinkan akses kamera</Text>
        <Text style={[font.small, { textAlign: 'center', marginVertical: space.lg }]}>Kamera hanya dipakai untuk memindai QR di layar mesin WasteUp. Tidak ada foto yang disimpan atau dikirim.</Text>
        {perm.canAskAgain ? (
          <Button title="Izinkan kamera" icon="camera" onPress={requestPerm} big />
        ) : (
          <>
            <Text style={[font.small, { textAlign: 'center', marginBottom: space.md }]}>Izin kamera sebelumnya ditolak. Aktifkan lewat Pengaturan HP → Aplikasi → WasteUp → Izin.</Text>
            <Button title="Buka pengaturan" icon="settings-outline" onPress={() => Linking.openSettings()} big />
          </>
        )}
        <Button title="Tidak bisa pakai kamera?" variant="ghost" icon="help-circle-outline" onPress={() => setHelp(true)} style={{ marginTop: space.md }} />
        <Button title="Kembali" variant="ghost" onPress={() => router.back()} style={{ marginTop: space.sm }} />
        {help ? <HelpSheet onClose={() => setHelp(false)} /> : null}
      </SafeAreaView>
    );
  }

  const frameColor = phase.k === 'error' ? colors.danger : phase.k === 'read' || phase.k === 'busy' || phase.k === 'connected' ? colors.secondary : colors.white;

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
          <Pressable onPress={() => router.back()} style={st.round} accessibilityRole="button" accessibilityLabel="Tutup pemindai"><Ionicons name="close" size={24} color="#fff" /></Pressable>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>Scan QR Mesin</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => setHelp(true)} style={st.round} accessibilityRole="button" accessibilityLabel="Bantuan memindai"><Ionicons name="help" size={22} color="#fff" /></Pressable>
            {!UI_PREVIEW ? (
              <Pressable onPress={() => setTorch((t) => !t)} style={[st.round, torch && { backgroundColor: colors.secondary }]} accessibilityRole="button" accessibilityLabel={torch ? 'Matikan senter' : 'Nyalakan senter'}>
                <Ionicons name={torch ? 'flash' : 'flash-outline'} size={22} color="#fff" />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={st.frame}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[st.corner, st[c], { borderColor: frameColor }]} />)}
            {phase.k === 'read' || phase.k === 'busy' ? (
              <View style={st.frameBadge}><Ionicons name="checkmark" size={36} color="#fff" /></View>
            ) : null}
          </View>
          <Text style={st.hint}>
            {phase.k === 'scan' ? 'Arahkan kamera ke QR di layar mesin.\nQR berganti setiap 30 detik.' : phase.k === 'read' ? 'QR terbaca' : phase.k === 'busy' ? 'Sedang diproses…' : ' '}
          </Text>
        </View>

        <View style={st.sheet}>
          {phase.k === 'scan' && (
            <View>
              <Text style={[font.h3, { textAlign: 'center' }]}>Menunggu QR</Text>
              <Text style={[font.small, { textAlign: 'center', marginTop: 4 }]}>
                Pindai <Text style={{ fontWeight: '700', color: colors.text }}>QR sesi</Text> untuk mulai setor, atau <Text style={{ fontWeight: '700', color: colors.text }}>QR klaim</Text> untuk mengambil poin setoran tanpa aplikasi.
              </Text>
              {UI_PREVIEW ? (
                <View style={{ marginTop: space.md, gap: space.sm }}>
                  <Text style={[font.tiny, { textAlign: 'center' }]}>Pratinjau tanpa kamera: pilih QR contoh untuk disimulasikan.</Text>
                  <Button title="Simulasikan QR sesi mesin" icon="qr-code-outline"
                    onPress={() => onScan({ data: `WU1.S.WST-SBY-0001.${currentWindow()}.${'0'.repeat(32)}` } as BarcodeScanningResult)} />
                  <Button title="Simulasikan QR klaim" icon="ticket-outline" variant="secondary"
                    onPress={() => onScan({ data: `WU1.C.WST-SBY-0001.PRVW0001.${Math.floor(Date.now() / 1000) + 120}.${'0'.repeat(32)}` } as BarcodeScanningResult)} />
                </View>
              ) : null}
            </View>
          )}

          {(phase.k === 'read' || phase.k === 'busy') && (
            <View>
              <Text style={[font.h3, { marginBottom: 2 }]}>{phase.kind === 'session' ? 'Menghubungkan ke mesin' : 'Memeriksa QR klaim'}</Text>
              <Text style={[font.small, { marginBottom: space.md }]}>Mesin {phase.machineCode}</Text>
              {STEPS.filter((s) => phase.kind === 'session' || s.k !== 'session').map((s, i, arr) => {
                const cur = phase.k === 'read' ? 0 : arr.findIndex((x) => x.k === phase.step);
                const done = i < cur; const active = i === cur;
                return (
                  <View key={s.k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 5 }}>
                    {done ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                      : active ? <ActivityIndicator size="small" color={colors.primary} style={{ width: 20 }} />
                        : <Ionicons name="ellipse-outline" size={20} color={colors.textFaint} />}
                    <Text style={[font.body, { marginLeft: 10, color: done || active ? colors.text : colors.textFaint, fontWeight: active ? '700' : '400' }]}>{s.label}</Text>
                  </View>
                );
              })}
              <Text style={[font.tiny, { marginTop: space.sm }]}>Jangan tutup aplikasi. Belum ada poin yang dihitung pada tahap ini.</Text>
            </View>
          )}

          {phase.k === 'error' && (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name={phase.icon} size={26} color={colors.danger} />
                <Text style={[font.h3, { color: colors.danger, marginLeft: 8, flex: 1 }]}>{phase.title}</Text>
              </View>
              <Text style={[font.body, { marginTop: space.sm }]}>{phase.cause}</Text>
              <View style={{ flexDirection: 'row', marginTop: space.sm, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md }}>
                <Ionicons name="arrow-forward-circle-outline" size={18} color={colors.primary} style={{ marginTop: 1 }} />
                <Text style={[font.small, { flex: 1, marginLeft: 8, color: colors.text }]}>{phase.action}</Text>
              </View>
              <View style={{ marginTop: space.md, gap: space.sm }}>
                {phase.sessionId ? (
                  <Button title="Buka sesi aktif" icon="open-outline" variant="secondary"
                    onPress={() => router.replace({ pathname: '/session/[id]', params: { id: phase.sessionId! } })} />
                ) : null}
                {phase.retry ? <Button title="Coba lagi" icon="refresh" onPress={() => submit(phase.retry!)} /> : null}
                <Button title="Pindai ulang" icon="scan" variant={phase.retry ? 'ghost' : 'primary'} onPress={retry} />
              </View>
            </View>
          )}

          {phase.k === 'connected' && (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="checkmark-circle" size={28} color={colors.primary} />
                <Text style={[font.h3, { marginLeft: 8, color: colors.primary }]}>{phase.resumed ? 'Melanjutkan sesi' : 'Terhubung ke mesin'}</Text>
              </View>
              <Text style={[font.h2, { marginTop: space.sm }]}>Halo, {firstName(profile)}!</Text>
              <Text style={font.body}><Text style={{ fontWeight: '700' }}>{phase.machineName}</Text></Text>
              <Text style={font.small}>{phase.machineCode}{phase.location ? ` · ${phase.location}` : ''}</Text>
              <View style={{ flexDirection: 'row', marginTop: space.md, backgroundColor: colors.mint, borderRadius: radius.md, padding: space.md }}>
                <Ionicons name="information-circle" size={18} color={colors.primary} style={{ marginTop: 1 }} />
                <Text style={[font.small, { flex: 1, marginLeft: 8, color: colors.text }]}>Masukkan botol satu per satu setelah layar mesin menyapamu. Poin masuk setelah setiap botol diterima mesin dan dikonfirmasi server.</Text>
              </View>
            </View>
          )}
        </View>
      </SafeAreaView>
      {help ? <HelpSheet onClose={() => setHelp(false)} /> : null}
    </View>
  );
}

function HelpSheet({ onClose }: { onClose: () => void }) {
  const items: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; text: string }[] = [
    { icon: 'qr-code-outline', title: 'QR sesi (di layar mesin)', text: 'Menghubungkan akunmu ke mesin untuk mulai setor. Berganti setiap 30 detik dan hanya bisa dipakai sekali.' },
    { icon: 'ticket-outline', title: 'QR klaim (setelah setor tanpa aplikasi)', text: 'Muncul di layar mesin bila kamu menyetor dengan menekan tombol di mesin. Berlaku 2 menit untuk mengambil poinnya.' },
    { icon: 'person-circle-outline', title: 'Tidak ada QR pribadi', text: 'Kamu yang memindai mesin, bukan sebaliknya. Memindai QR saja tidak menambah poin; poin masuk per botol yang diterima.' },
    { icon: 'camera-reverse-outline', title: 'Kamera tidak bisa dipakai?', text: 'Kamu tetap bisa menyetor dengan menekan tombol Mulai di mesin. Mesin menampilkan QR klaim selama 2 menit; poin hanya masuk ke akunmu bila QR itu dipindai.' },
    { icon: 'sunny-outline', title: 'QR sulit terbaca', text: 'Jaga jarak 15–30 cm, bersihkan lensa, hindari pantulan cahaya, atau nyalakan senter.' },
  ];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }]}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Tutup bantuan" />
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '80%' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.lg, paddingBottom: space.sm }}>
          <Text style={[font.h3, { flex: 1 }]}>Bantuan memindai</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Tutup"><Ionicons name="close" size={24} color={colors.text} /></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          {items.map((it) => (
            <View key={it.title} style={{ flexDirection: 'row', paddingVertical: space.sm }}>
              <Ionicons name={it.icon} size={22} color={colors.primary} style={{ marginTop: 2 }} />
              <View style={{ flex: 1, marginLeft: space.md }}>
                <Text style={[font.body, { fontWeight: '700' }]}>{it.title}</Text>
                <Text style={font.small}>{it.text}</Text>
              </View>
            </View>
          ))}
          <Button title="Lihat cara kerja mesin" variant="ghost" icon="information-circle-outline" onPress={() => { onClose(); router.push('/how-it-works'); }} style={{ marginTop: space.sm }} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const C = 34;
const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  frameBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: C, height: C },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 16 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 16 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 16 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 16 },
  hint: { color: '#fff', textAlign: 'center', marginTop: space.xl, fontWeight: '600', textShadowColor: '#000', textShadowRadius: 6, minHeight: 40 },
  sheet: { backgroundColor: colors.white, margin: space.lg, borderRadius: radius.xl, padding: space.lg, minHeight: 120, justifyContent: 'center' },
});
