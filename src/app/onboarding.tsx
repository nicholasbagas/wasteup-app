import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { FlatList, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BinIllustration } from '@/components/BinIllustration';
import { Button } from '@/components/ui';
import { useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { colors, font, radius, space } from '@/theme';

const PAGES = [
  { icon: 'leaf' as const, title: 'Ubah sampah menjadi nilai', text: 'Setiap botol plastik PET dan HDPE yang kamu setorkan ke mesin WasteUp tercatat dan bernilai poin.' },
  { icon: 'qr-code' as const, title: 'Setor botol, lalu scan QR struk', text: 'Masukkan botol satu per satu dalam posisi rebah, tekan Selesai, lalu pindai QR struk yang muncul di layar mesin.' },
  { icon: 'wallet' as const, title: 'Kumpulkan poin melalui WasteUp', text: 'Mesin memeriksa botol, server menghitung poin, dan saldo di Wallet bertambah setelah struk terverifikasi.' },
  { icon: 'trophy' as const, title: 'Tukar poin & lihat dampakmu', text: 'Tukar poin ke e-wallet atau voucher, lalu pantau riwayat, dampak, dan peringkatmu di komunitas.' },
];

export default function Onboarding() {
  const { width: winW, height: winH } = useWindowDimensions();
  // Di web aplikasi tampil dalam bingkai maks. 440 px (lihat _layout.tsx).
  const width = Platform.OS === 'web' ? Math.min(winW, 440) : winW;
  const [i, setI] = useState(0);
  const list = useRef<FlatList>(null);
  const setPrefs = usePrefs((s) => s.set);
  const session = useAuth((s) => s.session);

  const finish = () => {
    setPrefs({ onboardingDone: true });
    router.replace(session ? '/home' : '/login');
  };
  const next = () => {
    if (i >= PAGES.length - 1) return finish();
    // Di Android, scroll terprogram tidak selalu memicu onMomentumScrollEnd: indeks diperbarui langsung.
    setI(i + 1);
    list.current?.scrollToOffset({ offset: (i + 1) * width, animated: true });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', padding: space.lg }}>
        <Pressable onPress={finish} hitSlop={10}><Text style={{ color: colors.textMuted, fontWeight: '700' }}>Lewati</Text></Pressable>
      </View>
      <FlatList
        ref={list}
        data={PAGES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(p) => p.title}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item, index }) => (
          <View style={{ width, paddingHorizontal: space.xl, alignItems: 'center' }}>
            <View style={{ height: Math.min(300, winH * 0.38), justifyContent: 'center' }}>
              {index === 0 ? <BinIllustration width={260} /> : (
                <View style={{ width: 180, height: 180, borderRadius: 90, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={item.icon} size={88} color={colors.secondary} />
                </View>
              )}
            </View>
            <Text style={[font.h1, { textAlign: 'center', marginTop: space.lg }]}>{item.title}</Text>
            <Text style={[font.body, { textAlign: 'center', color: colors.textMuted, marginTop: space.md, lineHeight: 22 }]}>{item.text}</Text>
          </View>
        )}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: space.xl }}>
        {PAGES.map((_, k) => (
          <View key={k} style={{ width: k === i ? 24 : 8, height: 8, borderRadius: radius.pill, backgroundColor: k === i ? colors.gold : colors.border }} />
        ))}
      </View>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.xl }}>
        <Button title={i === PAGES.length - 1 ? 'Mulai' : 'Lanjut'} onPress={next} big variant="gold" />
      </View>
    </SafeAreaView>
  );
}
