import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/AppText';
import { Gradient, LeafGlow, useGradId } from '@/components/Brand';
import { Button } from '@/components/ui';
import { currentWindow, parseWasteUpQr, type ParsedQr } from '@shared/qrformat';
import { callApi } from '@/lib/api';
import { UI_PREVIEW } from '@/lib/config';
import { MachineReceiptSim } from '@/components/MachineReceiptSim';
import { useAuth, firstName } from '@/store/auth';
import { colors, font, gradients, radius, space } from '@/theme';

/**
 * Scan QR — fitur inti. Prinsip:
 * - Alur utama: QR STRUK. Setelah selesai memasukkan botol, mesin menampilkan QR berisi daftar botol
 *   + ID acak + tanda tangan mesin. Aplikasi tidak terhubung ke mesin; server memverifikasi QR dan
 *   menghitung poin. QR sesi (lama) dan QR klaim tetap didukung.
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
  WRONG_QR_TYPE: { icon: 'swap-horizontal', title: 'Jenis QR tidak sesuai', cause: 'QR ini bukan untuk langkah yang sedang kamu lakukan.', action: 'Pindai QR yang muncul di layar mesin setelah kamu menekan tombol Selesai.' },
  QR_EXPIRED: { icon: 'time', title: 'QR sudah kedaluwarsa', cause: 'QR di layar mesin berganti setiap 30 detik.', action: 'Pindai QR terbaru yang tampil di layar mesin.' },
  QR_USED: { icon: 'lock-closed', title: 'QR sudah dipakai', cause: 'Setiap QR hanya berlaku sekali supaya tidak bisa disalahgunakan.', action: 'Tunggu QR berikutnya muncul di mesin (paling lama 30 detik), lalu pindai lagi.' },
  UNKNOWN_MACHINE: { icon: 'hardware-chip', title: 'Mesin tidak terdaftar', cause: 'Kode mesin pada QR tidak ada di sistem WasteUp.', action: 'Pastikan kamu memindai mesin WasteUp resmi. Hubungi pengelola lokasi bila berulang.' },
  MACHINE_BUSY: { icon: 'people', title: 'Mesin sedang dipakai', cause: 'Ada pengguna lain yang sedang menyetor di mesin ini.', action: 'Tunggu sampai sesinya selesai, lalu pindai QR yang baru.' },
  MACHINE_FULL: { icon: 'trash', title: 'Tong sudah penuh', cause: 'Mesin berhenti menerima botol saat tong hampir penuh.', action: 'Gunakan mesin lain di dekatmu. Petugas akan mengosongkan tong ini.' },
  MACHINE_OFFLINE: { icon: 'cloud-offline', title: 'Mesin sedang offline', cause: 'Mesin tidak terhubung ke server saat ini.', action: 'Coba lagi beberapa saat lagi, atau setor tanpa aplikasi lalu klaim poinnya nanti.' },
  MACHINE_UNAVAILABLE: { icon: 'construct', title: 'Mesin sedang tidak beroperasi', cause: 'Mesin dalam perawatan atau dinonaktifkan pengelola.', action: 'Gunakan mesin lain. Lihat daftar di menu Lokasi mesin.' },
  ACTIVE_SESSION_ELSEWHERE: { icon: 'radio', title: 'Masih ada sesi aktif', cause: 'Akunmu masih tersambung ke mesin lain.', action: 'Buka sesi tersebut dan akhiri dulu, lalu pindai lagi.' },
  CLAIM_EXPIRED: { icon: 'time', title: 'QR klaim kedaluwarsa', cause: 'QR klaim hanya berlaku 2 menit setelah sesi selesai.', action: 'Poin sesi ini tidak bisa diklaim lagi. Lain kali, scan QR sesi sebelum memasukkan botol.' },
  RECEIPT_USED: { icon: 'copy', title: 'QR struk sudah diklaim', cause: 'Setiap QR struk punya ID acak dan hanya bisa diklaim sekali.', action: 'Cek Dompet Poin. Bila poinnya tidak ada di akunmu, hubungi bantuan dengan ID struk di layar mesin.' },
  TOO_MANY_RECEIPTS: { icon: 'hourglass', title: 'Terlalu banyak struk', cause: 'Akunmu mengklaim lebih dari 30 struk dalam satu jam.', action: 'Tunggu sebentar, lalu coba lagi.' },
  ALREADY_CLAIMED: { icon: 'copy', title: 'Poin sudah diklaim', cause: 'Sesi ini sudah pernah diklaim. Klaim ganda otomatis ditolak.', action: 'Cek Dompet Poin. Bila poinnya tidak ada di akunmu, hubungi bantuan.' },
  NETWORK: { icon: 'wifi', title: 'Koneksi bermasalah', cause: 'HP tidak bisa menghubungi server WasteUp.', action: 'Periksa koneksi internet, lalu coba lagi. Belum ada yang tercatat.' },
  NOT_CONFIGURED: { icon: 'settings', title: 'Server belum diatur', cause: 'Aplikasi ini belum terhubung ke server WasteUp.', action: 'Gunakan Mode Demo untuk mencoba alurnya.' },
};
const FAIL = { icon: 'close-circle' as const, title: 'Transaksi gagal', cause: 'Server tidak dapat memproses permintaan ini.', action: 'Coba lagi. Bila berulang, hubungi bantuan.' };

/** Kamera dipakai di semua HP, termasuk APK Pratinjau. Hanya versi web pratinjau yang tanpa kamera. */
const NO_CAMERA = UI_PREVIEW && Platform.OS === 'web';

const STEPS: { k: Step; label: string }[] = [
  { k: 'verify', label: 'Membaca QR' },
  { k: 'server', label: 'Memverifikasi ke server' },
  { k: 'session', label: 'Menyiapkan sesi' },
];

export default function Scanner() {
  const [perm, requestPerm] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [help, setHelp] = useState(false);
  const [sim, setSim] = useState(false);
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
    } else if (qr.kind === 'receipt') {
      const r = await callApi('/app/receipts', { qr: qr.raw });
      if (!r.ok) return fail(r.code, undefined, qr);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const d = r.data;
      router.replace({
        pathname: '/claim-result',
        params: {
          mode: 'receipt', points: String(d.points), bottles: String(d.bottles), rejected: String(d.rejected ?? 0),
          machine: d.machine?.name ?? qr.machineCode, location: d.machine?.location ?? '', rid: d.receipt_id ?? qr.receiptId,
          items: JSON.stringify(d.items ?? []), sync: '0',
        },
      });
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

  if (!NO_CAMERA && !perm) return <View style={{ flex: 1, backgroundColor: colors.black }} />;
  if (!NO_CAMERA && perm && !perm.granted) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'center' }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}>
          <Ionicons name="camera-outline" size={48} color={colors.secondary} />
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

  const frameColor = phase.k === 'error' ? colors.danger : colors.primary;
  const verifying = phase.k === 'read' || phase.k === 'busy';

  // Tahap verifikasi: layar penuh hijau tua dengan cincin progres + checklist (seperti mockup).
  if (verifying) {
    const steps = STEPS.filter((s) => phase.kind === 'session' || s.k !== 'session');
    const cur = phase.k === 'read' ? 1 : steps.findIndex((x) => x.k === phase.step);
    return (
      <Gradient stops={gradients.screen} vertical style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, alignItems: 'center', paddingHorizontal: space.xl }}>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700', marginTop: space.xl }} accessibilityRole="header">
            {phase.kind === 'session' ? 'Memverifikasi QR…' : phase.kind === 'receipt' ? 'Memeriksa QR struk…' : 'Memeriksa QR klaim…'}
          </Text>
          <View style={{ marginTop: space.xxl }}><ProgressRing /></View>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '600', textAlign: 'center', marginTop: space.xl }}>Mohon tunggu sebentar…</Text>
          <Text style={[font.small, { textAlign: 'center', marginTop: 4 }]}>Mesin {phase.machineCode}</Text>
          <View style={{ alignSelf: 'stretch', marginTop: space.xl, paddingHorizontal: space.lg }} accessibilityLiveRegion="polite">
            {steps.map((s, i) => {
              const done = i < cur; const active = i === cur;
              const label = s.k === 'verify' ? 'QR terbaca' : s.k === 'server' ? (phase.kind === 'session' ? 'Memverifikasi mesin' : phase.kind === 'receipt' ? 'Server menghitung poin' : 'Memverifikasi klaim') : 'Menyiapkan sesi';
              return (
                <View key={s.k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9 }}>
                  {done ? (
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="checkmark" size={17} color={colors.white} />
                    </View>
                  ) : active ? <ActivityIndicator size="small" color={colors.primary} style={{ width: 26 }} />
                    : <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.primary }} />}
                  <Text style={{ marginLeft: 14, fontSize: 16, color: done || active ? colors.text : colors.textMuted, fontWeight: active ? '700' : '500' }}>{label}</Text>
                </View>
              );
            })}
          </View>
          <Text style={[font.tiny, { textAlign: 'center', marginTop: 'auto', marginBottom: space.xl }]}>Jangan tutup aplikasi. Belum ada poin yang dihitung pada tahap ini.</Text>
        </SafeAreaView>
        <LeafGlow size={220} style={{ right: -60, bottom: -40 }} opacity={0.14} />
      </Gradient>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.black }}>
      {NO_CAMERA ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1A211D' }]} />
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
          <Pressable onPress={() => router.back()} style={st.round} accessibilityRole="button" accessibilityLabel="Kembali" hitSlop={8}>
            <Ionicons name="chevron-back" size={26} color="#fff" />
          </Pressable>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 18 }} accessibilityRole="header">Scan QR</Text>
          {!NO_CAMERA ? (
            <Pressable onPress={() => setTorch((t) => !t)} style={[st.round, torch && { backgroundColor: colors.primaryDark }]} accessibilityRole="button" accessibilityLabel={torch ? 'Matikan senter' : 'Nyalakan senter'}>
              <Ionicons name={torch ? 'flashlight' : 'flashlight-outline'} size={22} color="#fff" />
            </Pressable>
          ) : <View style={{ width: 44 }} />}
        </View>

        {phase.k === 'scan' ? (
          <Text style={st.hint}>Arahkan kamera ke QR{'\n'}pada layar mesin WasteUp</Text>
        ) : null}

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={st.frame}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => <View key={c} style={[st.corner, st[c], { borderColor: frameColor }]} />)}
            {phase.k === 'connected' ? (
              <View style={st.frameBadge}><Ionicons name="checkmark" size={36} color="#fff" /></View>
            ) : null}
          </View>
        </View>

        {phase.k === 'scan' && (
          <View style={{ paddingHorizontal: space.xl, paddingBottom: space.lg, alignItems: 'center' }}>
            <View style={st.tip}>
              <Text style={{ color: '#fff', textAlign: 'center', fontSize: 14, lineHeight: 20 }}>Masukkan botol, tekan Selesai di mesin,{'\n'}lalu pindai QR struk yang muncul di layar.</Text>
            </View>
            {UI_PREVIEW ? (
              <View style={{ alignSelf: 'stretch', marginTop: space.md, gap: space.sm }}>
                <Text style={[font.tiny, { textAlign: 'center', color: '#D6E2DB' }]}>{NO_CAMERA ? 'Pratinjau tanpa kamera: pilih QR contoh untuk disimulasikan.' : 'Pratinjau: pindai QR struk dari versi web (Simulasikan setor di mesin), atau pakai tombol di bawah.'}</Text>
                <Button title="Simulasikan setor di mesin" icon="qr-code-outline" onPress={() => setSim(true)} />
                <Button title="QR sesi (mode lama)" icon="link-outline" variant="secondary"
                  onPress={() => onScan({ data: `WU1.S.WST-SBY-0001.${currentWindow()}.${'0'.repeat(32)}` } as BarcodeScanningResult)} />
              </View>
            ) : null}
            <Pressable onPress={() => setHelp(true)} accessibilityRole="button" style={({ pressed }) => [st.helpPill, pressed && { opacity: 0.8 }]}>
              <Ionicons name="help-circle" size={20} color="#fff" />
              <Text style={{ color: '#fff', fontWeight: '600', marginLeft: 8 }}>Butuh bantuan?</Text>
            </Pressable>
          </View>
        )}

        {phase.k === 'error' && (
          <View style={st.sheet}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name={phase.icon} size={26} color={colors.danger} />
              <Text style={[font.h3, { color: colors.danger, marginLeft: 8, flex: 1 }]}>{phase.title}</Text>
            </View>
            <Text style={[font.body, { marginTop: space.sm }]}>{phase.cause}</Text>
            <View style={{ flexDirection: 'row', marginTop: space.sm, backgroundColor: colors.bg, borderRadius: radius.md, padding: space.md }}>
              <Ionicons name="arrow-forward-circle-outline" size={18} color={colors.secondary} style={{ marginTop: 1 }} />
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
          <View style={st.sheet}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={28} color={colors.primary} />
              <Text style={[font.h3, { marginLeft: 8, color: colors.secondary }]}>{phase.resumed ? 'Melanjutkan sesi' : 'Terhubung ke mesin'}</Text>
            </View>
            <Text style={[font.h2, { marginTop: space.sm }]}>Halo, {firstName(profile)}!</Text>
            <Text style={font.body}><Text style={{ fontWeight: '700' }}>{phase.machineName}</Text></Text>
            <Text style={font.small}>{phase.machineCode}{phase.location ? ` · ${phase.location}` : ''}</Text>
            <View style={{ flexDirection: 'row', marginTop: space.md, backgroundColor: colors.mint, borderRadius: radius.md, padding: space.md }}>
              <Ionicons name="information-circle" size={18} color={colors.secondary} style={{ marginTop: 1 }} />
              <Text style={[font.small, { flex: 1, marginLeft: 8, color: colors.text }]}>Masukkan botol satu per satu setelah layar mesin menyapamu. Poin masuk setelah setiap botol diterima mesin dan dikonfirmasi server.</Text>
            </View>
          </View>
        )}
      </SafeAreaView>
      {help ? <HelpSheet onClose={() => setHelp(false)} /> : null}
      {UI_PREVIEW && sim && phase.k === 'scan' ? (
        <MachineReceiptSim onClose={() => setSim(false)} onScan={(raw) => { setSim(false); onScan({ data: raw } as BarcodeScanningResult); }} />
      ) : null}
    </View>
  );
}

/** Cincin progres hijau→emas yang berputar, dengan ikon QR di tengah. */
function ProgressRing({ size = 170 }: { size?: number }) {
  const spin = useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, []);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const r = size / 2 - 8; const c = 2 * Math.PI * r;
  const gid_ring = useGradId('ring');
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Sedang memproses">
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={9} fill="none" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size}>
          <Defs>
            <SvgLinearGradient id={gid_ring} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.primary} /><Stop offset="1" stopColor={colors.gold} />
            </SvgLinearGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={`url(#${gid_ring})`} strokeWidth={9} fill="none" strokeLinecap="round"
            strokeDasharray={`${c * 0.7} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </Svg>
      </Animated.View>
      <Ionicons name="qr-code" size={size * 0.38} color={colors.white} />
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
      <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '80%' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: space.lg, paddingBottom: space.sm }}>
          <Text style={[font.h3, { flex: 1 }]}>Bantuan memindai</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Tutup"><Ionicons name="close" size={24} color={colors.text} /></Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: space.lg }}>
          {items.map((it) => (
            <View key={it.title} style={{ flexDirection: 'row', paddingVertical: space.sm }}>
              <Ionicons name={it.icon} size={22} color={colors.secondary} style={{ marginTop: 2 }} />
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

const C = 40;
const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 250, height: 250, alignItems: 'center', justifyContent: 'center' },
  tip: { backgroundColor: 'rgba(20,40,30,0.85)', borderRadius: radius.lg, paddingHorizontal: space.lg, paddingVertical: space.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  helpPill: { flexDirection: 'row', alignItems: 'center', marginTop: space.lg, paddingHorizontal: 20, minHeight: 46, borderRadius: radius.pill, backgroundColor: 'rgba(10,20,15,0.85)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  frameBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: C, height: C },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5, borderTopLeftRadius: 18 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5, borderTopRightRadius: 18 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5, borderBottomLeftRadius: 18 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5, borderBottomRightRadius: 18 },
  hint: { color: '#fff', textAlign: 'center', marginTop: space.lg, fontSize: 16, lineHeight: 23, fontWeight: '500', textShadowColor: '#000', textShadowRadius: 6 },
  sheet: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, margin: space.lg, borderRadius: radius.xl, padding: space.lg, minHeight: 120, justifyContent: 'center' },
});
