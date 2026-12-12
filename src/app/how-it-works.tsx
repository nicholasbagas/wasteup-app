import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Pressable, View, type ScrollViewInstance } from 'react-native';
import { Text } from '@/components/AppText';
import { BinIllustration, CUTAWAY_PARTS, type BinView } from '@/components/BinIllustration';
import { Banner, Card, Screen, SectionTitle, TopBar } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

const VIEWS: { k: BinView; label: string }[] = [
  { k: 'depan', label: 'Depan' }, { k: 'samping', label: 'Samping' }, { k: 'belakang', label: 'Belakang' }, { k: 'potongan', label: 'Potongan dalam' },
];

const STAGES = [
  { n: 1, title: 'SIAGA', text: 'Layar mesin menampilkan "Tekan Mulai lalu masukkan botol". Mesin tidak perlu terhubung ke aplikasimu.', hl: [1, 9], icon: 'tv' as const },
  { n: 2, title: 'BOTOL MASUK', text: 'Tekan tombol Mulai, lalu masukkan botol satu per satu lewat lubang depan Ø110 mm.', hl: [2, 3, 9], icon: 'enter' as const },
  { n: 3, title: 'IDENTIFIKASI & PENIMBANGAN', text: 'Kamera ESP32-CAM memotret botol. Gambarnya diolah OpenCV, lalu model AI MobileNet SSD mengenali jenis dan ukuran botol. Sensor berat (load cell) menimbangnya.', hl: [4, 5], icon: 'scan' as const },
  { n: 4, title: 'KEPUTUSAN', text: 'Dikenali sebagai botol plastik PET/HDPE yang kosong → DITERIMA. Kaleng/logam, bukan botol, masih berisi, atau berat < 5 g → DITOLAK dan botol bisa diambil kembali.', hl: [4, 5], icon: 'git-branch' as const },
  { n: 5, title: 'PEMBUANGAN', text: 'Saat diterima, servo memiringkan talang sehingga botol jatuh ke dalam badan tong.', hl: [6], icon: 'arrow-down-circle' as const, tilt: true },
  { n: 6, title: 'QR STRUK', text: 'Tekan Selesai (atau maksimal 20 botol). Layar menampilkan daftar botol dan QR struk dengan ID acak yang ditandatangani mesin. QR tampil 2 menit.', hl: [1, 8, 9], icon: 'qr-code' as const },
  { n: 7, title: 'SCAN & POIN', text: 'Pindai QR struk dengan aplikasi. Server memeriksa tanda tangan mesin, menghitung poin dari data botol, lalu saldomu bertambah. Satu QR hanya bisa diklaim sekali.', hl: [8], icon: 'wallet' as const },
];

/** Alur WasteUp 6 langkah, sama dengan Gambar 2 di makalah penelitian (Registrasi → Umpan balik). */
const FLOW: { t: string; d: string; icon: React.ComponentProps<typeof Ionicons>['name']; href?: '/profile-edit' | '/scanner' | '/points' | '/reward' | '/leaderboard'; local?: boolean }[] = [
  { t: 'Registrasi', d: 'Buat akun. Setiap setoran dan poin tercatat atas namamu.', icon: 'person-add', href: '/profile-edit' },
  { t: 'Setor', d: 'Masukkan botol yang sudah dipilah ke mesin, lalu pindai QR struk. Banyak botol? Pakai Waste Pickup.', icon: 'scan', href: '/scanner' },
  { t: 'Identifikasi', d: 'Kamera AI (ESP32-CAM, OpenCV, MobileNet SSD) mengenali botol, sensor berat menimbangnya.', icon: 'camera', local: true },
  { t: 'Poin', d: 'Server memeriksa tanda tangan struk, mencatat setoran, dan menghitung poin.', icon: 'star', href: '/points' },
  { t: 'Penukaran', d: 'Tukar poin ke saldo e-wallet atau voucher. Diproses tim WasteUp setelah kamu konfirmasi.', icon: 'gift', href: '/reward' },
  { t: 'Umpan balik', d: 'Lihat riwayat, dampak, dan papan peringkat.', icon: 'trophy', href: '/leaderboard' },
];

const QUICK = [
  { t: 'Tekan Mulai & masukkan botol', d: 'Lewat lubang depan Ø110 mm, posisi rebah, satu per satu. Tidak perlu scan dulu.' },
  { t: 'Mesin memeriksa', d: 'Kamera AI mengenali jenis dan ukuran botol, sensor berat menimbangnya. Kaleng dan bukan botol ditolak.' },
  { t: 'Tekan Selesai', d: 'Layar mesin menampilkan daftar botol dan QR struk dengan ID acak.' },
  { t: 'Scan QR struk', d: 'Pakai tombol Scan di aplikasi. QR hanya bisa diklaim sekali.' },
  { t: 'Poin masuk ke akunmu', d: 'Server memeriksa QR, menghitung poin dari data botol, saldo bertambah.' },
];

const RULES = [
  'Hanya PET dan HDPE; logam ditolak',
  'Botol yang masih berisi ditolak',
  'Berat di bawah 5 gram ditolak',
  'Sesi selesai otomatis setelah 60 detik tanpa botol',
  'Maksimal 50 botol per sesi',
  'Berhenti menerima saat tong 95% penuh, normal lagi di bawah 90%',
];

export default function HowItWorks() {
  const [view, setView] = useState<BinView>('depan');
  const [stage, setStage] = useState(0);
  const st = STAGES[stage];
  // Tautan langkah hanya aktif setelah masuk (layar tujuannya butuh akun).
  const signedIn = useAuth((s) => !!s.session);
  // Langkah 3 (Identifikasi) tidak punya layar sendiri: lompat ke bagian "Model mesin",
  // buka tampilan potongan, dan sorot sensor pada tahap identifikasi.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const modelY = useRef(0);
  const showIdentification = () => {
    setView('potongan');
    setStage(STAGES.findIndex((x) => x.title.startsWith('IDENTIFIKASI')));
    scrollRef.current?.scrollTo({ y: Math.max(0, modelY.current - 8), animated: true });
  };
  return (
    <Screen scrollRef={scrollRef}>
      <TopBar title="Cara Kerja WasteUp" />
      <SectionTitle title="Alur WasteUp dalam 6 langkah" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.lg }}>
        {FLOW.map((x, i) => ({ ...x, href: signedIn ? x.href : undefined })).map((f, i) => (
          <Pressable key={f.t} onPress={f.local ? showIdentification : f.href ? () => router.push(f.href!) : undefined}
            accessibilityRole={f.href || f.local ? 'link' : 'text'}
            accessibilityLabel={`Langkah ${i + 1}, ${f.t}. ${f.d}`}
            accessibilityHint={f.local ? 'Menampilkan sensor mesin di bagian Model mesin' : undefined}
            style={({ pressed }) => [{ width: '48.5%', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.md }, pressed && (f.href || f.local) ? { opacity: 0.75 } : null]}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#1B1405', fontWeight: '800' }}>{i + 1}</Text>
              </View>
              <Text style={[font.body, { fontWeight: '800', marginLeft: 8, flex: 1 }]} numberOfLines={1}>{f.t}</Text>
              <Ionicons name={f.icon} size={18} color={colors.secondary} />
            </View>
            <Text style={[font.tiny, { marginTop: 6, lineHeight: 16 }]}>{f.d}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[font.body, { lineHeight: 22 }]}>
        <Text style={{ fontWeight: '800' }}>Tutup pintar WasteUp</Text> dipasang pada badan tong 42 liter. Badan tong tidak diubah; tutup ini mengenali botol dengan kamera AI, menimbangnya, lalu mengirim datanya ke server untuk dihitung menjadi poin.
      </Text>
      <Banner tone="warning" icon="flask" text="Rancangan ini mengikuti makalah WasteUp (OPI 2026, Bab IV C) dan belum diuji di lapangan. Kamera di dalam mesin hanya untuk mengenali botol; QR struk di layar mesin dipindai dengan aplikasimu." />

      <SectionTitle title="Setor botol dalam 5 langkah" />
      <Card style={{ paddingVertical: space.sm }}>
        {QUICK.map((q, i) => (
          <View key={q.t} style={{ flexDirection: 'row', paddingVertical: space.sm }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.white, fontWeight: '800' }}>{i + 1}</Text>
              </View>
              {i < QUICK.length - 1 ? <View style={{ width: 2, flex: 1, backgroundColor: colors.mint, marginTop: 4 }} /> : null}
            </View>
            <View style={{ flex: 1, marginLeft: space.md, paddingBottom: space.sm }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{q.t}</Text>
              <Text style={font.small}>{q.d}</Text>
            </View>
          </View>
        ))}
      </Card>

      <View onLayout={(e) => { modelY.current = e.nativeEvent.layout.y; }}>
        <SectionTitle title="Model mesin" />
      </View>
      <Card style={{ alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: space.md, justifyContent: 'center' }}>
          {VIEWS.map((v) => (
            <Pressable key={v.k} onPress={() => setView(v.k)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: view === v.k ? colors.primary : colors.mint }}>
              <Text style={{ color: view === v.k ? colors.white : colors.primary, fontWeight: '700', fontSize: 13 }}>{v.label}</Text>
            </Pressable>
          ))}
        </View>
        <BinIllustration view={view} width={view === 'depan' ? 320 : 280} highlight={view === 'potongan' ? st.hl : undefined} tilt={view === 'potongan' && !!st.tilt} />
        <Text style={[font.tiny, { textAlign: 'center', marginTop: 6 }]}>Tutup 352 × 352 × 320 mm · badan 348 × 510 × 334 mm · tinggi total ±75 cm. Ilustrasi skematis.</Text>
      </Card>

      <SectionTitle title="Bagian luar" />
      <Card>
        {['Lubang masuk botol Ø110 mm dengan cincin LED', 'Layar sentuh 3,5 inci untuk QR dan status', 'Tombol Mulai/Selesai', 'Stiker "BOTOL PLASTIK SAJA"', 'Rok tutup hijau tua, dinding putih opal, panel miring hitam', 'Port daya dan saklar di belakang'].map((t) => (
          <View key={t} style={{ flexDirection: 'row', paddingVertical: 5 }}>
            <Ionicons name="checkmark-circle" size={18} color={colors.secondary} />
            <Text style={[font.body, { marginLeft: 8, flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </Card>

      <SectionTitle title="Komponen utama (tampilan potongan)" />
      <Card>
        {CUTAWAY_PARTS.map((p) => (
          <Pressable key={p.n} onPress={() => setView('potongan')} style={{ flexDirection: 'row', paddingVertical: 7 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: st.hl.includes(p.n) && view === 'potongan' ? '#E0A100' : colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: colors.white, fontWeight: '800', fontSize: 12 }}>{p.n}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{p.name}</Text>
              <Text style={font.tiny}>{p.detail}</Text>
            </View>
          </Pressable>
        ))}
        <Text style={[font.tiny, { marginTop: 6 }]}>Opsi motor pemutar botol masih tahap perencanaan dan pengujian; belum ada di firmware utama.</Text>
      </Card>

      <SectionTitle title={`Detail alur (${STAGES.length} tahap)`} />
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {STAGES.map((s, i) => (
            <Pressable key={s.n} onPress={() => { setStage(i); setView('potongan'); }} style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: i === stage ? colors.primary : colors.mint }}>
              <Text style={{ color: i === stage ? colors.white : colors.primary, fontWeight: '800' }}>{s.n}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md }}>
          <Ionicons name={st.icon} size={24} color={colors.primary} />
          <Text style={[font.h3, { marginLeft: 8 }]}>TAHAP {st.n} — {st.title}</Text>
        </View>
        <Text style={[font.body, { marginTop: 6, lineHeight: 21 }]}>{st.text}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md }}>
          <Pressable disabled={stage === 0} onPress={() => setStage(stage - 1)}><Text style={{ color: stage === 0 ? colors.textFaint : colors.primary, fontWeight: '700' }}>‹ Sebelumnya</Text></Pressable>
          <Pressable disabled={stage === STAGES.length - 1} onPress={() => setStage(stage + 1)}><Text style={{ color: stage === STAGES.length - 1 ? colors.textFaint : colors.primary, fontWeight: '700' }}>Berikutnya ›</Text></Pressable>
        </View>
      </Card>

      <SectionTitle title="Diagram alur" />
      <Card>
        {[
          ['hardware-chip', 'Tekan Mulai di mesin', 'Tidak perlu scan dulu'],
          ['camera', 'Pemeriksaan botol', 'Kamera AI mengenali botol · sensor berat menimbang'],
          ['git-branch', 'DITERIMA / DITOLAK', 'Yang ditolak dikembalikan'],
          ['qr-code', 'QR struk di layar', 'Daftar botol + ID acak + tanda tangan mesin'],
          ['phone-portrait', 'Scan dengan APK WasteUp', 'Sekali pakai'],
          ['server', 'Server WasteUp', 'Memeriksa QR & menghitung poin'],
          ['wallet', 'Poin masuk ke akunmu', 'Tampil otomatis tanpa refresh'],
        ].map(([icon, t, d], i, arr) => (
          <View key={t} style={{ alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', backgroundColor: colors.mint, borderRadius: radius.md, padding: space.md }}>
              <Ionicons name={icon as any} size={22} color={colors.primary} />
              <View style={{ marginLeft: space.md, flex: 1 }}>
                <Text style={[font.body, { fontWeight: '800' }]}>{t}</Text>
                <Text style={font.tiny}>{d}</Text>
              </View>
            </View>
            {i < arr.length - 1 ? <Ionicons name="arrow-down" size={18} color={colors.textFaint} style={{ marginVertical: 4 }} /> : null}
          </View>
        ))}
      </Card>

      <SectionTitle title="Perhitungan poin" />
      <Card>
        <Text style={[font.body, { fontWeight: '700' }]}>Poin = (berat g × 1 + volume ml ÷ 100 × 2) × faktor pengenalan × pengali kampanye</Text>
        <Text style={[font.small, { marginTop: 6 }]}>Produk dikenali pasti: faktor 1 · hanya ukurannya yang terbaca: 0,5 · dibulatkan · 1–120 per botol · berat dibatasi berat kosong produk × 1,2 · ditolak = 0. Dihitung di server, bukan di HP.</Text>
        {[['Botol 330 ml, 14 g, dikenali', '21'], ['Botol 600 ml, 16,4 g, dikenali', '28'], ['Botol 600 ml, 16,4 g, hanya ukuran', '14'], ['Botol 1,5 L, 35 g, dikenali', '65'], ['Botol masih berisi', '0']].map(([a, b]) => (
          <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={font.small}>{a}</Text><Text style={{ fontWeight: '800', color: colors.primary }}>{b}</Text>
          </View>
        ))}
      </Card>

      <SectionTitle title="Aturan operasional" />
      <Card>
        {RULES.map((r) => (
          <View key={r} style={{ flexDirection: 'row', paddingVertical: 5 }}>
            <Ionicons name="shield-checkmark" size={18} color={colors.primary} />
            <Text style={[font.body, { marginLeft: 8, flex: 1 }]}>{r}</Text>
          </View>
        ))}
      </Card>
      <Banner tone="warning" icon="construct" text="Status perangkat: mesin dengan kamera AI ini masih rancangan dan BELUM diuji pada perangkat fisik maupun di lapangan." />
    </Screen>
  );
}
