import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { FONT, Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gradient } from '@/components/Brand';
import { colors, gradients } from '@/theme';

/** Tombol Scan di tengah: lingkaran emas yang menonjol di atas tab bar, membuka kamera penuh. */
function ScanTab() {
  const pulse = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
      loop.start();
    });
    return () => loop?.stop();
  }, [pulse]);
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });
  return (
    <View style={st.scanSlot} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Scan QR mesin"
        onPress={() => router.push('/scanner')}
        style={({ pressed }) => [st.scanWrap, pressed && { transform: [{ scale: 0.94 }] }]}
        hitSlop={6}
      >
        <Animated.View pointerEvents="none" style={[st.scanRing, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
        <View style={st.scanBorder}>
          <Gradient stops={gradients.gold} borderRadius={31} style={st.scanBtn}>
            <Ionicons name="scan" size={30} color={colors.onGold} />
          </Gradient>
        </View>
      </Pressable>
      <Text style={st.scanLabel}>Scan</Text>
    </View>
  );
}

const st = StyleSheet.create({
  scanSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  scanWrap: { marginTop: -34, width: 70, height: 70, alignItems: 'center', justifyContent: 'center' },
  scanRing: { position: 'absolute', width: 62, height: 62, borderRadius: 31, backgroundColor: colors.gold },
  scanBorder: {
    width: 70, height: 70, borderRadius: 35, backgroundColor: colors.bgDeep, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
    shadowColor: colors.gold, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 10,
  },
  scanBtn: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  scanLabel: { fontSize: 11, color: colors.gold, fontFamily: FONT.bold, marginTop: -3 },
});

export default function TabsLayout() {
  // Android SDK 58 selalu edge-to-edge: tab bar harus memberi ruang untuk bar navigasi/gestur sistem.
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 8);
  const icon = (on: React.ComponentProps<typeof Ionicons>['name'], off: React.ComponentProps<typeof Ionicons>['name']) =>
    ({ color, size, focused }: { color: unknown; size: number; focused: boolean }) => <Ionicons name={focused ? on : off} size={size} color={color as string} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Animasi pindah tab bawaan navigator (tanpa library tambahan): layar bergeser halus.
        animation: 'shift',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          height: 62 + bottom, paddingBottom: bottom, paddingTop: 8, backgroundColor: colors.bgDeep,
          borderTopColor: colors.border, borderTopWidth: 1, overflow: 'visible',
        },
        tabBarLabelStyle: { fontSize: 11, fontFamily: FONT.semibold },
        sceneStyle: { backgroundColor: colors.bg },
      } as any}
    >
      <Tabs.Screen name="home" options={{ title: 'Beranda', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="history" options={{ title: 'Aktivitas', tabBarIcon: icon('trophy', 'trophy-outline') }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan', tabBarButton: () => <ScanTab /> }} />
      <Tabs.Screen name="reward" options={{ title: 'Reward', tabBarIcon: icon('gift', 'gift-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
