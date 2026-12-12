import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Screen, SectionTitle, TopBar, type IconName } from '@/components/ui';
import { colors, font, space } from '@/theme';
import { PICKUP_MIN_BOTTLES } from '@/lib/pickup';

/**
 * Panduan memilah botol: prinsip "Pilah dari sumber" dan saran penyuluhan aturan memilah dari makalah WasteUp.
 * Isinya mengikuti rancangan mesin di makalah (kamera AI + sensor berat) dan aturan Waste Pickup.
 */
const ACCEPT: { icon: IconName; t: string; d: string }[] = [
  { icon: 'water-outline', t: 'Botol plastik PET', d: 'Botol air mineral, teh, dan minuman ringan.' },
  { icon: 'flask-outline', t: 'Botol plastik HDPE', d: 'Botol plastik tebal tidak tembus pandang, misalnya botol susu.' },
];

const PREP: { icon: IconName; t: string; d: string }[] = [
  { icon: 'beaker-outline', t: 'Kosongkan isinya', d: 'Botol yang masih berisi ditolak mesin.' },
  { icon: 'resize-outline', t: 'Biarkan bentuknya utuh', d: 'Jangan dipipihkan. Kamera mesin mengenali jenis dan ukuran botol dari bentuknya; botol gepeng bisa tidak dikenali.' },
  { icon: 'pricetag-outline', t: 'Jangan lepas labelnya', d: 'Produk yang dikenali pasti = poin penuh. Kalau hanya ukurannya yang terbaca = setengah poin.' },
  { icon: 'arrow-forward-circle-outline', t: 'Masukkan satu per satu', d: 'Lewat lubang depan, tunggu sampai mesin selesai memeriksa sebelum memasukkan botol berikutnya.' },
];

const REJECT: { icon: IconName; t: string }[] = [
  { icon: 'ban-outline', t: 'Kaleng dan benda logam (dikenali kamera lalu ditolak)' },
  { icon: 'ban-outline', t: 'Botol yang masih berisi' },
  { icon: 'ban-outline', t: 'Botol di bawah 5 gram' },
  { icon: 'ban-outline', t: 'Sampah selain botol plastik: kertas, kardus, kantong kresek, sisa makanan' },
];

/** Kuis singkat (makalah Saran 4: baru 35,4% warga tahu aturan memilah terbaru). Hanya latihan: tidak memberi poin. */
const QUIZ: { q: string; options: string[]; answer: number; why: string }[] = [
  { q: 'Botol air mineral yang masih ada sisa airnya…', options: ['Diterima', 'Ditolak'], answer: 1, why: 'Botol yang masih berisi ditolak. Habiskan atau buang isinya dulu.' },
  { q: 'Kaleng minuman aluminium…', options: ['Diterima', 'Ditolak'], answer: 1, why: 'Mesin WasteUp hanya menerima botol plastik PET dan HDPE. Kaleng dikenali lalu ditolak.' },
  { q: 'Supaya muat banyak, botol sebaiknya…', options: ['Dipipihkan dulu', 'Dibiarkan utuh'], answer: 1, why: 'Kamera mengenali jenis dan ukuran botol dari bentuknya. Botol gepeng bisa tidak dikenali.' },
  { q: 'Label pada botol sebaiknya…', options: ['Dilepas', 'Dibiarkan terpasang'], answer: 1, why: 'Botol berlabel lebih mudah dikenali pasti, sehingga poinnya penuh.' },
  { q: 'Botol susu plastik tebal (HDPE) yang sudah kosong…', options: ['Diterima', 'Ditolak'], answer: 0, why: 'HDPE termasuk plastik yang diterima, asal sudah kosong.' },
];

function Quiz() {
  const [picked, setPicked] = useState<(number | null)[]>(QUIZ.map(() => null));
  const done = picked.every((x) => x !== null);
  const score = picked.filter((x, i) => x === QUIZ[i].answer).length;
  return (
    <Card>
      {QUIZ.map((item, i) => {
        const p = picked[i];
        return (
          <View key={item.q} style={{ paddingVertical: space.sm, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
            <Text style={[font.body, { fontWeight: '700' }]}>{i + 1}. {item.q}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {item.options.map((o, k) => {
                const chosen = p === k;
                const right = k === item.answer;
                const bg = p === null ? colors.mint : chosen ? (right ? colors.primary : colors.danger) : right ? colors.primaryDark : colors.mint;
                return (
                  <Pressable key={o} disabled={p !== null} onPress={() => setPicked(picked.map((x, j) => (j === i ? k : x)))}
                    accessibilityRole="button" accessibilityState={{ selected: chosen, disabled: p !== null }}
                    accessibilityLabel={`${o}${p !== null && right ? ', jawaban benar' : ''}`}
                    style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center', backgroundColor: bg }}>
                    <Text style={{ color: p !== null && (chosen || right) ? colors.white : colors.secondary, fontWeight: '700' }}>{o}</Text>
                  </Pressable>
                );
              })}
            </View>
            {p !== null ? (
              <Text style={[font.small, { marginTop: 6, color: p === item.answer ? colors.secondary : colors.danger }]} accessibilityLiveRegion="polite">
                {p === item.answer ? 'Benar. ' : 'Kurang tepat. '}<Text style={font.small}>{item.why}</Text>
              </Text>
            ) : null}
          </View>
        );
      })}
      {done ? (
        <View style={{ marginTop: space.sm, alignItems: 'center' }}>
          <Text style={[font.h3, { color: score === QUIZ.length ? colors.gold : colors.text }]}>Skor {score}/{QUIZ.length}</Text>
          <Button title="Ulangi kuis" variant="ghost" icon="refresh" onPress={() => setPicked(QUIZ.map(() => null))} />
        </View>
      ) : null}
    </Card>
  );
}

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

      <SectionTitle title="Kuis singkat: sudah paham?" />
      <Quiz />

      <View style={{ marginTop: space.lg }}>
        <Banner tone="info" icon="car" text={`Waste Pickup memakai aturan yang sama: hanya botol plastik. Ajukan saat sudah terkumpul minimal ${PICKUP_MIN_BOTTLES} botol; petugas menghitung dan menimbangnya saat diambil.`} />
      </View>
      <Button title="Lihat cara kerja mesin" variant="secondary" icon="hardware-chip-outline" style={{ marginTop: space.md }} onPress={() => router.push('/how-it-works')} />
    </Screen>
  );
}
