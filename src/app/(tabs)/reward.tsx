import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { GoldCoin } from '@/components/Brand';
import { Button, Card, Screen, SectionTitle } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, space } from '@/theme';

/**
 * Reward: jujur soal status. Penukaran poin BELUM aktif (company profile Des 2026: "Tukar poin ke e-wallet — RENCANA"),
 * jadi halaman ini tidak menampilkan katalog hadiah atau tombol tukar yang tidak berfungsi.
 */
const HOW = [
  { icon: 'scan-outline' as const, title: 'Dari mana poin didapat', text: 'Dari setiap botol plastik PET/HDPE yang diterima Smart Lid WasteUp setelah kamu scan QR di mesin.' },
  { icon: 'calculator-outline' as const, title: 'Berapa poin per botol', text: 'Dihitung server dari berat dan volume botol: 1 sampai 120 poin per botol. Botol ditolak = 0 poin.' },
  { icon: 'time-outline' as const, title: 'Kapan poin masuk', text: 'Beberapa detik setelah mesin mengirim data dan server mengonfirmasi. Sebelum itu poin belum dihitung sebagai saldo.' },
  { icon: 'receipt-outline' as const, title: 'Cara memeriksanya', text: 'Setiap perubahan saldo tercatat di Poin saya, lengkap dengan bukti transaksi per botol.' },
];

export default function Reward() {
  const wallet = useWallet((s) => s.wallet);
  return (
    <Screen>
      <Text style={[font.h2, { textAlign: 'center', marginBottom: space.sm }]} accessibilityRole="header">Reward</Text>

      <View style={{ alignItems: 'center' }}>
        <GiftArt />
        <Text style={{ color: colors.text, fontSize: 17, textAlign: 'center', lineHeight: 25, marginTop: space.md, paddingHorizontal: space.lg }}>
          Nantinya poinmu bisa ditukar dengan berbagai hadiah menarik!
        </Text>
        <View style={{ alignSelf: 'stretch', marginTop: space.xl, minHeight: 54, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.borderHi, backgroundColor: colors.cardHi, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
          accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="Segera hadir, penukaran belum tersedia">
          <Ionicons name="hourglass-outline" size={18} color={colors.textMuted} />
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16, marginLeft: 8 }}>Segera Hadir</Text>
        </View>
        <Text style={[font.tiny, { textAlign: 'center', marginTop: space.sm }]}>Fitur penukaran poin saat ini masih dalam pengembangan.</Text>
      </View>

      <Card style={{ marginTop: space.xl, flexDirection: 'row', alignItems: 'center' }} onPress={() => router.push('/points')}>
        <GoldCoin size={46} icon="star" />
        <View style={{ marginLeft: space.md, flex: 1 }}>
          <Text style={font.small}>Poin yang sudah terkumpul</Text>
          <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>{wallet ? fmtInt(wallet.balance) : '–'} <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textMuted }}>Poin</Text></Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Card>
      <View style={{ marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, flexDirection: 'row' }}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.secondary} style={{ marginTop: 1 }} />
        <Text style={[font.small, { flex: 1, marginLeft: 8 }]}>Poinmu tetap aman dan tercatat. Saat penukaran dibuka, setiap penukaran meminta konfirmasimu, dan poin tidak pernah diubah menjadi uang secara otomatis.</Text>
      </View>

      <SectionTitle title="Memahami poin" />
      <Card style={{ paddingVertical: space.sm }}>
        {HOW.map((h, i) => (
          <View key={h.title} style={{ flexDirection: 'row', paddingVertical: space.md, borderBottomWidth: i < HOW.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={h.icon} size={18} color={colors.secondary} />
            </View>
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{h.title}</Text>
              <Text style={font.small}>{h.text}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Card style={{ marginTop: space.md }}>
        <Text style={{ color: colors.gold, fontWeight: '700' }}>Contoh perhitungan</Text>
        {[['Botol 600 ml, 16,4 g, barcode terbaca', '28'], ['Botol 600 ml, barcode tidak terbaca', '14'], ['Botol 1,5 L, 35 g, barcode terbaca', '65'], ['Botol masih berisi', '0']].map(([a, b], i, arr) => (
          <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: i < arr.length - 1 ? 1 : 0, borderBottomColor: colors.border, gap: 12 }}>
            <Text style={[font.small, { flex: 1 }]}>{a}</Text><Text style={{ fontWeight: '800', color: b === '0' ? colors.textMuted : colors.secondary }}>{b} Poin</Text>
          </View>
        ))}
        <Text style={[font.tiny, { marginTop: 8 }]}>Saat ada kampanye, poin bisa dikali pengali kampanye. Rumus lengkap ada di Point Wallet.</Text>
      </Card>
      <Button title="Cara kerja Smart Lid" variant="ghost" icon="information-circle-outline" onPress={() => router.push('/how-it-works')} style={{ marginTop: space.md }} />
    </Screen>
  );
}

/** Ilustrasi kado hijau berpita emas + konfeti (dekoratif). */
function GiftArt() {
  return (
    <View style={{ width: 240, height: 190 }} importantForAccessibility="no-hide-descendants">
      <Svg width={240} height={190} viewBox="0 0 240 190">
        <Defs>
          <SvgLinearGradient id="gBox" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#3CC877" /><Stop offset="1" stopColor="#13703F" /></SvgLinearGradient>
          <SvgLinearGradient id="gLid" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#4ED487" /><Stop offset="1" stopColor="#1E8E4E" /></SvgLinearGradient>
          <SvgLinearGradient id="gRib" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#F5CC5C" /><Stop offset="1" stopColor="#C9962A" /></SvgLinearGradient>
        </Defs>
        {[[30, 40, 20, '#E8B43A'], [205, 30, -30, '#E8B43A'], [20, 120, 50, '#2FB866'], [215, 110, -45, '#2FB866'], [60, 15, -20, '#5FD394'], [180, 160, 30, '#E8B43A'], [45, 165, 10, '#E8B43A']].map(([x, y, r, c], i) => (
          <Rect key={i} x={x as number} y={y as number} width="10" height="4" rx="1" fill={c as string} transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <Rect x="62" y="88" width="116" height="90" rx="6" fill="url(#gBox)" />
        <Rect x="54" y="66" width="132" height="30" rx="6" fill="url(#gLid)" />
        <Rect x="111" y="66" width="18" height="112" fill="url(#gRib)" />
        <Path d="M120 66 C 95 30, 62 40, 80 62 C 88 70, 110 68, 120 66 Z" fill="url(#gRib)" />
        <Path d="M120 66 C 145 30, 178 40, 160 62 C 152 70, 130 68, 120 66 Z" fill="url(#gRib)" />
        <Circle cx="120" cy="64" r="8" fill="#F5CC5C" />
      </Svg>
    </View>
  );
}
