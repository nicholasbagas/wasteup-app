import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Screen, SectionTitle, TopBar, type IconName } from '@/components/ui';
import { colors, font, space } from '@/theme';

/**
 * Panduan memilah botol: prinsip "Pilah dari sumber" dan saran penyuluhan aturan memilah dari makalah WasteUp.
 * Isinya mengikuti aturan mesin Smart Lid v2 dan Waste Pickup yang sudah berlaku di aplikasi.
 */
const ACCEPT: { icon: IconName; t: string; d: string }[] = [
  { icon: 'water-outline', t: 'Botol plastik PET', d: 'Botol air mineral, teh, dan minuman ringan.' },
  { icon: 'flask-outline', t: 'Botol plastik HDPE', d: 'Botol plastik tebal tidak tembus pandang, misalnya botol susu.' },
];

const PREP: { icon: IconName; t: string; d: string }[] = [
  { icon: 'beaker-outline', t: 'Kosongkan isinya', d: 'Botol yang masih berisi ditolak mesin.' },
  { icon: 'resize-outline', t: 'Biarkan bentuknya utuh', d: 'Jangan dipipihkan. Sensor mesin mengukur ukuran botol, dan botol yang gepeng bisa terbaca lebih kecil.' },
  { icon: 'barcode-outline', t: 'Jangan lepas label & barcode', d: 'Barcode terbaca = poin penuh. Tidak terbaca = setengah poin.' },
  { icon: 'arrow-forward-circle-outline', t: 'Masukkan rebah, bagian bawah dulu', d: 'Satu per satu lewat lubang depan, barcode menghadap ke atas.' },
];

const REJECT: { icon: IconName; t: string }[] = [
  { icon: 'ban-outline', t: 'Kaleng dan benda logam (ditolak sensor logam)' },
  { icon: 'ban-outline', t: 'Botol yang masih berisi' },
  { icon: 'ban-outline', t: 'Botol di bawah 5 gram' },
  { icon: 'ban-outline', t: 'Sampah selain botol plastik: kertas, kardus, kantong kresek, sisa makanan' },
];

function Line({ icon, t, d, tone = colors.secondary }: { icon: IconName; t: string; d?: string; tone?: string }) {
  return (
    <View style={{ flexDirection: 'row', paddingVertical: space.sm }}>
      <Ionicons name={icon} size={22} color={tone} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, marginLeft: space.md }}>
        <Text style={[font.body, { fontWeight: '700' }]}>{t}</Text>
        {d ? <Text style={font.small}>{d}</Text> : null}
      </View>
    </View>
  );
}

export default function Guide() {
  return (
    <Screen>
      <TopBar title="Panduan memilah botol" />
      <Text style={[font.body, { lineHeight: 22 }]}>
        WasteUp hanya memberi poin untuk botol plastik yang sudah dipilah dengan benar. Pilah dari rumah, supaya botol tidak tercampur sampah lain.
      </Text>

      <SectionTitle title="Yang diterima" />
      <Card style={{ paddingVertical: space.xs }}>{ACCEPT.map((x) => <Line key={x.t} {...x} />)}</Card>

      <SectionTitle title="Siapkan sebelum disetor" />
      <Card style={{ paddingVertical: space.xs }}>{PREP.map((x) => <Line key={x.t} {...x} tone={colors.gold} />)}</Card>

      <SectionTitle title="Yang ditolak" />
      <Card style={{ paddingVertical: space.xs }}>{REJECT.map((x) => <Line key={x.t} {...x} tone={colors.danger} />)}</Card>

      <SectionTitle title="Kenapa dipilah dari rumah?" />
      <Card>
        <Text style={[font.small, { lineHeight: 20 }]}>
          Sampah yang tercampur sulit diolah. Di TPST Bantargebang, pengolahan sampah menjadi bahan bakar (RDF) belum berjalan baik karena sampah dari rumah belum terpilah. Sebaliknya, di TPST Sidoarjo warga yang memilah naik dari 20% (2016) menjadi 68% (2024) setelah ada hadiah dan pengakuan.
        </Text>
        <Text style={[font.tiny, { marginTop: 6 }]}>Sumber: rangkuman pustaka di makalah penelitian WasteUp (OPI 2026).</Text>
      </Card>

      <View style={{ marginTop: space.lg }}>
        <Banner tone="info" icon="car" text="Waste Pickup memakai aturan yang sama: hanya botol plastik. Ajukan saat botolmu sudah terkumpul penuh; beratnya ditimbang petugas saat diambil." />
      </View>
      <Button title="Lihat cara kerja mesin" variant="secondary" icon="hardware-chip-outline" style={{ marginTop: space.md }} onPress={() => router.push('/how-it-works')} />
    </Screen>
  );
}
