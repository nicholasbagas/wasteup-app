import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BinIllustration, CUTAWAY_PARTS, type BinView } from '@/components/BinIllustration';
import { Banner, Card, Screen, SectionTitle, TopBar } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

const VIEWS: { k: BinView; label: string }[] = [
  { k: 'depan', label: 'Depan' }, { k: 'samping', label: 'Samping' }, { k: 'belakang', label: 'Belakang' }, { k: 'potongan', label: 'Potongan dalam' },
];

const STAGES = [
  { n: 1, title: 'SIAGA', text: 'Layar mesin menampilkan QR Code dinamis yang berganti setiap 30 detik, dengan instruksi untuk memindai QR.', hl: [1], icon: 'qr-code' as const },
  { n: 2, title: 'PENGGUNA TERHUBUNG', text: 'Kamu memindai QR lewat aplikasi. Server memeriksa QR dan membuka sesi untuk akunmu. LED berubah biru dan layar mesin menyapamu: "Halo! Silakan masukkan botol."', hl: [1, 2, 10], icon: 'link' as const },
  { n: 3, title: 'BOTOL MASUK', text: 'Masukkan botol lewat lubang depan Ø110 mm dalam posisi rebah, bagian bawah lebih dulu, barcode menghadap ke atas.', hl: [2, 3], icon: 'enter' as const },
  { n: 4, title: 'IDENTIFIKASI & PENGUKURAN', text: 'Load cell menimbang botol, 2 sensor jarak (ToF) mengukur diameternya, scanner GM65 membaca barcode produk, dan sensor induktif memeriksa ada logam atau tidak.', hl: [4, 5, 6, 7], icon: 'scan' as const },
  { n: 5, title: 'KEPUTUSAN', text: 'Memenuhi kriteria → DITERIMA. Logam, bahan tidak diterima, masih berisi, atau berat < 5 g → DITOLAK dan botol bisa diambil kembali.', hl: [6, 7], icon: 'git-branch' as const },
  { n: 6, title: 'PEMBUANGAN', text: 'Saat diterima, servo memiringkan talang sekitar 35° sehingga botol jatuh ke dalam badan tong.', hl: [8], icon: 'arrow-down-circle' as const, tilt: true },
  { n: 7, title: 'PENGIRIMAN POIN', text: 'Mesin mengirim data botol ke server dengan tanda tangan digital. Server memeriksa ulang dan menghitung poin, lalu saldo di aplikasi bertambah dalam hitungan detik.', hl: [10], icon: 'cloud-upload' as const },
  { n: 8, title: 'SELESAI', text: 'Sesi berakhir saat kamu menekan Akhiri, tombol di mesin, 60 detik tanpa botol, atau setelah 50 botol. Aplikasi menampilkan ringkasan penyetoran.', hl: [11], icon: 'flag' as const },
];

const QUICK = [
  { t: 'Buka aplikasi & scan QR', d: 'QR di layar mesin berganti setiap 30 detik.' },
  { t: 'Masukkan botol', d: 'Lewat lubang depan Ø110 mm, posisi rebah, satu per satu.' },
  { t: 'Mesin memeriksa', d: 'Sensor menolak logam, load cell menimbang, barcode dan sensor jarak mengukur ukuran.' },
  { t: 'Botol diterima', d: 'Talang miring 35° dan botol jatuh ke dalam tong. Botol yang ditolak bisa diambil kembali.' },
  { t: 'Poin masuk ke akunmu', d: 'Server menghitung poin, saldo di aplikasi bertambah.' },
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
  return (
    <Screen>
      <TopBar title="Cara Kerja Mesin" />
      <Text style={[font.body, { lineHeight: 22 }]}>
        <Text style={{ fontWeight: '800' }}>WasteUp Smart Lid v2</Text> adalah tutup pintar yang dipasang pada badan tong 42 liter. Badan tong tidak diubah; tutup ini memeriksa, menimbang, dan mencatat setiap botol plastik lalu mengirim datanya ke server untuk dihitung menjadi poin.
      </Text>
      <Banner tone="info" icon="bulb" text="QR di layar mesin menghubungkan akunmu ke mesin. Barcode pada botol dibaca scanner di dalam mesin. Keduanya berbeda." />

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

      <SectionTitle title="Model mesin" />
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

      <SectionTitle title="Detail alur (8 tahap)" />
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
          ['phone-portrait', 'APK WasteUp', 'Masuk ke akun'],
          ['qr-code', 'Scan QR mesin', 'Server membuka sesi untuk akunmu'],
          ['hardware-chip', 'Mesin siap menerima', 'Layar mesin menyapamu'],
          ['scan', 'Pemeriksaan botol', 'Berat · diameter · barcode · logam'],
          ['git-branch', 'DITERIMA / DITOLAK', 'Ditolak = 0 poin'],
          ['server', 'Server WasteUp', 'Memeriksa data & menghitung poin'],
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
        <Text style={[font.body, { fontWeight: '700' }]}>Poin = (berat g × 1 + volume ml ÷ 100 × 2) × faktor barcode × pengali kampanye</Text>
        <Text style={[font.small, { marginTop: 6 }]}>Barcode terbaca: faktor 1 · tidak terbaca (ukuran dari ToF): 0,5 · dibulatkan · 1–120 per botol · berat dibatasi berat kosong produk × 1,2 · ditolak = 0. Dihitung di server, bukan di HP.</Text>
        {[['Botol 330 ml, 14 g, barcode', '21'], ['Botol 600 ml, 16,4 g, barcode', '28'], ['Botol 600 ml, 16,4 g, tanpa barcode', '14'], ['Botol 1,5 L, 35 g, barcode', '65'], ['Botol masih berisi', '0']].map(([a, b]) => (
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
      <Banner tone="warning" icon="construct" text="Status perangkat: firmware Smart Lid v2 sudah diuji di simulasi host, tetapi BELUM diuji pada ESP32 dan mesin fisik." />
    </Screen>
  );
}
