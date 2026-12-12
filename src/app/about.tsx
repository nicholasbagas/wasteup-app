import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { LogoMark } from '@/components/Logo';
import { Card, Screen, SectionTitle, TopBar, type IconName } from '@/components/ui';
import { colors, font, radius, space } from '@/theme';

/**
 * Tentang WasteUp: dasar penelitian aplikasi ini, diringkas dari makalah OPI 2026
 * "Tong Sampah Anorganik dengan Sistem Penambahan Poin untuk Mengubah Mindset Masyarakat".
 * Angka di sini adalah temuan penelitian lain yang dirangkum di makalah, bukan hasil uji WasteUp.
 */
const FINDINGS = [
  { big: '93,8%', vs: '35,4%', text: 'responden di 12 kota tahu tentang 3R, tetapi hanya 35,4% yang tahu aturan memilah sampah yang terbaru.', src: 'Urban Household Behavior 2025' },
  { big: '68,75%', vs: '31,25%', text: 'warga Gilingan, Surakarta paham jenis sampah, tetapi yang rutin memilah hanya 31,25%.', src: 'KAP Gilingan' },
  { big: '20% → 68%', vs: null, text: 'warga yang memilah di TPST Sidoarjo naik dari 2016 ke 2024 setelah ada hadiah dan pengakuan dari lingkungan.', src: 'TPST Sidoarjo' },
];

const PRINCIPLES: { icon: IconName; t: string; d: string; href?: '/points' | '/reward' | '/leaderboard' | '/guide' }[] = [
  { icon: 'flash', t: 'Hadiah cepat', d: 'Poin masuk begitu server memverifikasi QR struk dari mesin.', href: '/points' },
  { icon: 'gift', t: 'Penukaran fleksibel', d: 'Tukar poin ke saldo e-wallet atau voucher belanja.', href: '/reward' },
  { icon: 'trophy', t: 'Pengakuan sosial', d: 'Papan peringkat dan rekap dampak memberi alasan untuk terus menyetor.', href: '/leaderboard' },
  { icon: 'leaf', t: 'Pilah dari sumber', d: 'Poin hanya untuk botol plastik yang dipilah dengan benar dan diterima mesin.', href: '/guide' },
];

const TEAM = ['Nicholas Bagas Maheswara', 'Nauval Zidan Hatta', 'Nurzhafran Mikail', 'Muhammad Alif Wahyu Ramadhan'];

export default function About() {
  return (
    <Screen>
      <TopBar title="Tentang WasteUp" />
      <View style={{ alignItems: 'center', marginBottom: space.md }}>
        <LogoMark size={64} />
        <Text style={[font.h2, { marginTop: space.sm }]}>WasteUp</Text>
        {/* Slogan utama + tagline pendamping, sama dengan profil perusahaan dan layar lain. */}
        <Text style={{ color: colors.gold, fontWeight: '700' }}>Turn Waste Into Poin</Text>
        <Text style={[font.tiny, { marginTop: 2 }]}>Your Waste, Your Value.</Text>
      </View>
      <Text style={[font.body, { lineHeight: 22 }]}>
        WasteUp mengubah setoran botol plastik yang sudah dipilah menjadi poin yang bisa ditukar dengan saldo e-wallet atau voucher. Tujuannya membuat memilah sampah menjadi kebiasaan yang langsung menguntungkan.
      </Text>

      <SectionTitle title="Berawal dari penelitian" />
      <Card>
        <Text style={[font.tiny, { color: colors.gold, fontWeight: '800', letterSpacing: 1 }]}>OLIMPIADE PENELITIAN INDONESIA 2026 · INNOVATION SCIENCE</Text>
        <Text style={[font.body, { fontWeight: '700', marginTop: 4 }]}>Tong Sampah Anorganik dengan Sistem Penambahan Poin untuk Mengubah Mindset Masyarakat</Text>
        <Text style={[font.small, { marginTop: 6 }]}>Studi pustaka dari 31 sumber tentang kebiasaan memilah sampah di kota besar Indonesia, mesin setor sampah, dan sistem poin.</Text>
      </Card>

      <SectionTitle title="Masalahnya: tahu, tapi belum memilah" />
      {FINDINGS.map((f) => (
        <Card key={f.src} style={{ marginBottom: space.sm }}>
          <Text style={{ color: colors.gold, fontSize: 24, fontWeight: '800' }}>{f.big}</Text>
          <Text style={[font.small, { marginTop: 2, lineHeight: 19 }]}>{f.text}</Text>
          <Text style={[font.tiny, { marginTop: 4 }]}>Sumber: {f.src}</Text>
        </Card>
      ))}

      <SectionTitle title="Empat prinsip hadiah WasteUp" />
      <Card style={{ paddingVertical: space.xs }}>
        {PRINCIPLES.map((p, i) => (
          <Pressable key={p.t} onPress={p.href ? () => router.push(p.href!) : undefined} accessibilityRole="link"
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }, pressed && { opacity: 0.7 }]}>
            <View style={{ width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={p.icon} size={18} color={colors.secondary} />
            </View>
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{p.t}</Text>
              <Text style={font.small}>{p.d}</Text>
            </View>
            {p.href ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null}
          </Pressable>
        ))}
      </Card>

      <SectionTitle title="Rancangan mesin" />
      <Card>
        <Text style={[font.body, { lineHeight: 21 }]}>
          Sesuai makalah (Bab IV C), mesin WasteUp mengenali sampah dengan kamera <Text style={{ fontWeight: '700' }}>ESP32-CAM</Text>, pengolah gambar <Text style={{ fontWeight: '700' }}>OpenCV</Text>, dan model AI <Text style={{ fontWeight: '700' }}>MobileNet SSD</Text>, lalu menimbangnya dengan <Text style={{ fontWeight: '700' }}>sensor berat</Text>. Hasilnya dicatat lewat QR struk ke akunmu.
        </Text>
        <Text style={[font.body, { fontWeight: '700', marginTop: space.md }]}>Kenapa baru botol plastik?</Text>
        <Text style={[font.small, { marginTop: 2, lineHeight: 19 }]}>
          Makalah membahas sampah anorganik. Tahap awal dibatasi pada botol plastik PET dan HDPE karena bentuknya seragam sehingga lebih mudah dikenali kamera dan ditimbang, serta sudah punya jalur daur ulang yang jelas. Jenis anorganik lain menyusul setelah uji coba.
        </Text>
      </Card>

      <SectionTitle title="Tim" />
      <Card>
        {TEAM.map((n) => (
          <View key={n} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}>
            <Ionicons name="person-circle-outline" size={20} color={colors.secondary} />
            <Text style={[font.body, { marginLeft: space.sm }]}>{n}</Text>
          </View>
        ))}
        <Text style={[font.small, { marginTop: space.sm }]}>SMA Al Falah Darmo, Surabaya</Text>
      </Card>

      <Text style={[font.tiny, { marginTop: space.lg, lineHeight: 16 }]}>
        Angka di atas berasal dari penelitian lain yang dirangkum di makalah. Dampak WasteUp sendiri belum diuji di lapangan dan akan diukur saat uji coba.
      </Text>
    </Screen>
  );
}
