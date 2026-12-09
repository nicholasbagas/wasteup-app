import React, { useState } from 'react';
import { Linking } from 'react-native';
import { Text } from '@/components/AppText';
import { Button, Card, Screen, TopBar } from '@/components/ui';
import { font, space } from '@/theme';

const FAQ = [
  ['Botol apa saja yang diterima?', 'Hanya botol plastik PET dan HDPE yang kosong. Kaleng dan benda logam ditolak sensor induktif. Berat di bawah 5 gram juga ditolak.'],
  ['Bagaimana poin dihitung?', 'Poin = (berat gram × 1 + volume ml ÷ 100 × 2) × faktor barcode × pengali kampanye. Barcode terbaca = 1, tidak terbaca = 0,5. Dibulatkan, minimal 1 dan maksimal 120 per botol. Perhitungan final selalu dilakukan server.'],
  ['QR saya ditolak "kedaluwarsa"?', 'QR di layar mesin berganti setiap 30 detik. Pindai QR terbaru yang sedang tampil.'],
  ['Apa beda QR sesi dan QR klaim?', 'QR sesi (di layar saat mesin siaga) menghubungkan akunmu sebelum menyetor. QR klaim muncul setelah sesi tanpa aplikasi selesai, berlaku 2 menit dan hanya bisa diklaim sekali.'],
  ['Poin belum masuk?', 'Bila koneksi mesin atau HP terputus, status menjadi "Menunggu sinkronisasi". Poin baru masuk setelah server menerima dan memverifikasi data dari mesin. Kirim ulang dari mesin tidak akan menggandakan poin.'],
  ['Kapan sesi berakhir?', 'Otomatis setelah 60 detik tanpa botol, saat menekan Akhiri sesi, atau setelah 50 botol.'],
  ['Apakah poin bisa ditukar?', 'Belum. Penukaran ke saldo e-wallet dan voucher sedang disiapkan. Saat dibuka, setiap penukaran meminta konfirmasimu dan poin tidak pernah diubah menjadi uang secara otomatis.'],
];

export default function Help() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Screen>
      <TopBar title="Pusat bantuan" />
      {FAQ.map(([q, a], i) => (
        <Card key={q} style={{ marginBottom: space.sm, padding: space.md }} onPress={() => setOpen(open === i ? null : i)}>
          <Text style={[font.body, { fontWeight: '700' }]}>{q}</Text>
          {open === i ? <Text style={[font.small, { marginTop: 6, lineHeight: 19 }]}>{a}</Text> : null}
        </Card>
      ))}
      <Text style={[font.small, { marginTop: space.lg }]}>Masih ada masalah? Hubungi tim WasteUp dan sertakan ID transaksi dari halaman Bukti transaksi.</Text>
      <Button title="Instagram @wasteup_" variant="secondary" icon="logo-instagram" style={{ marginTop: space.md }}
        onPress={() => Linking.openURL('https://instagram.com/wasteup_')} />
      <Button title="Website wasteup-starts-new.vercel.app" variant="ghost" icon="globe-outline" style={{ marginTop: space.sm }}
        onPress={() => Linking.openURL('https://wasteup-starts-new.vercel.app')} />
    </Screen>
  );
}
