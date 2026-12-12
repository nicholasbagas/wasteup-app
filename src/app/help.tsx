import React, { useState } from 'react';
import { Linking } from 'react-native';
import { Text } from '@/components/AppText';
import { Button, Card, Screen, TopBar } from '@/components/ui';
import { font, space } from '@/theme';

const FAQ = [
  ['Botol apa saja yang diterima?', 'Hanya botol plastik PET dan HDPE yang kosong. Kaleng, benda logam, dan sampah selain botol dikenali kamera mesin lalu ditolak. Berat di bawah 5 gram juga ditolak.'],
  ['Bagaimana poin dihitung?', 'Poin = (berat gram × 1 + volume ml ÷ 100 × 2) × faktor pengenalan × pengali kampanye. Produk dikenali pasti oleh kamera = 1, hanya ukurannya yang terbaca = 0,5. Dibulatkan, minimal 1 dan maksimal 120 per botol. Perhitungan final selalu dilakukan server.'],
  ['Bagaimana cara setor?', 'Tekan Mulai di mesin, masukkan botol, lalu tekan Selesai. Layar mesin menampilkan QR struk berisi botolmu. Pindai QR itu dengan tombol Scan di aplikasi. Kamu tidak perlu menghubungkan HP ke mesin.'],
  ['Kenapa QR struk selalu berbeda?', 'Setiap struk punya ID acak dan tanda tangan khusus dari mesin itu. Server hanya menerima QR yang tanda tangannya cocok, dan setiap ID hanya bisa diklaim sekali, jadi QR tidak bisa dipalsukan atau dipakai dua kali.'],
  ['QR struk ditolak "sudah diklaim"?', 'QR itu sudah dipindai sebelumnya (oleh kamu atau orang lain). Pindai segera setelah muncul. Bila poinnya tidak ada di akunmu, hubungi bantuan dengan ID struk yang tampil di layar mesin.'],
  ['Poin belum masuk?', 'Bila koneksi mesin atau HP terputus, status menjadi "Menunggu sinkronisasi". Poin baru masuk setelah server menerima dan memverifikasi data dari mesin. Kirim ulang dari mesin tidak akan menggandakan poin.'],
  ['Kapan sesi berakhir?', 'Otomatis setelah 60 detik tanpa botol, saat menekan Akhiri sesi, atau setelah 50 botol.'],
  ['Apakah poin bisa ditukar?', 'Bisa, lewat tab Reward: pilih E-Wallet atau Voucher, pilih nominal, lalu konfirmasi. Poin dipotong di server dan penukaran diproses tim WasteUp secara manual. Bila ditolak, poin dikembalikan. Poin tidak pernah diubah menjadi uang secara otomatis.'],
  ['Bagaimana papan peringkat dihitung?', 'Dari jumlah botol yang diterima mesin pada periode itu (berat sebagai penentu bila sama), dihitung di server. Nama tampil singkat tanpa email atau nomor HP. Kamu bisa bersembunyi lewat Pengaturan › Tampil di papan peringkat.'],
  ['Apa itu rekap dampak?', 'Jumlah botol dan berat yang kamu setor lewat mesin, ditambah berat penjemputan yang sudah ditimbang petugas. Lihat di Profil › Peringkat & dampak.'],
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
