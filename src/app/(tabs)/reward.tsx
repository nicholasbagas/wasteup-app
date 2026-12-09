import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Button, Card, Pill, Screen, SectionTitle } from '@/components/ui';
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
      <Text style={[font.h1, { marginBottom: space.lg }]}>Reward</Text>

      <Card style={{ backgroundColor: colors.goldBg, borderColor: '#EBD9A8' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="trending-up" size={24} color={colors.white} />
          </View>
          <View style={{ marginLeft: space.md, flex: 1 }}>
            <Text style={{ color: colors.goldDark, fontWeight: '700' }}>Poin yang bisa dikumpulkan</Text>
            <Text style={{ fontSize: 30, fontWeight: '800', color: colors.text }}>{wallet ? fmtInt(wallet.balance) : '–'} <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textMuted }}>poin</Text></Text>
          </View>
        </View>
        <Button title="Lihat rincian poin" variant="ghost" icon="list" onPress={() => router.push('/points')} style={{ marginTop: space.md, backgroundColor: colors.white }} />
      </Card>

      <SectionTitle title="Penukaran poin" />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[font.h3, { flex: 1 }]}>Belum dibuka</Text>
          <Pill label="Segera" tone="yellow" icon="hourglass-outline" />
        </View>
        <Text style={[font.small, { marginTop: 6 }]}>
          WasteUp sedang menyiapkan penukaran poin ke saldo e-wallet dan voucher. Daftar hadiah baru ditampilkan setelah benar-benar tersedia, jadi belum ada yang bisa ditukar hari ini.
        </Text>
        <View style={{ marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.bg, flexDirection: 'row' }}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} style={{ marginTop: 1 }} />
          <Text style={[font.small, { flex: 1, marginLeft: 8 }]}>Poinmu tetap aman dan tercatat. Saat penukaran dibuka, setiap penukaran akan meminta konfirmasimu dan poin tidak pernah diubah menjadi uang secara otomatis.</Text>
        </View>
      </Card>

      <SectionTitle title="Memahami poin" />
      <Card style={{ paddingVertical: space.sm }}>
        {HOW.map((h, i) => (
          <View key={h.title} style={{ flexDirection: 'row', paddingVertical: space.md, borderBottomWidth: i < HOW.length - 1 ? 1 : 0, borderBottomColor: colors.border }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={h.icon} size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{h.title}</Text>
              <Text style={font.small}>{h.text}</Text>
            </View>
          </View>
        ))}
      </Card>
      <Card style={{ marginTop: space.md }}>
        <Text style={[font.body, { fontWeight: '700' }]}>Contoh perhitungan</Text>
        {[['Botol 600 ml, 16,4 g, barcode terbaca', '28'], ['Botol 600 ml, barcode tidak terbaca', '14'], ['Botol 1,5 L, 35 g, barcode terbaca', '65'], ['Botol masih berisi', '0']].map(([a, b]) => (
          <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 }}>
            <Text style={[font.small, { flex: 1 }]}>{a}</Text><Text style={{ fontWeight: '800', color: colors.primary }}>{b} poin</Text>
          </View>
        ))}
        <Text style={[font.tiny, { marginTop: 8 }]}>Saat ada kampanye, poin bisa dikali pengali kampanye. Rumus lengkap ada di halaman Cara kerja mesin.</Text>
      </Card>
      <Button title="Cara kerja Smart Lid" variant="ghost" icon="information-circle-outline" onPress={() => router.push('/how-it-works')} style={{ marginTop: space.md }} />
    </Screen>
  );
}
