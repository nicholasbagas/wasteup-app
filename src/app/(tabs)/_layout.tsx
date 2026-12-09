import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable } from 'react-native';
import { FONT, Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme';

/** Tab "Scan" tampil seperti tab biasa, tapi membuka layar kamera penuh. */
function ScanTab() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scan QR mesin"
      onPress={() => router.push('/scanner')}
      style={({ pressed }) => [{ flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 5 }, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name="scan-outline" size={24} color={colors.textFaint} />
      <Text style={{ fontSize: 11, color: colors.textFaint, fontFamily: FONT.semibold, marginTop: 2 }}>Scan</Text>
    </Pressable>
  );
}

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
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          height: 62 + bottom, paddingBottom: bottom, paddingTop: 8, backgroundColor: colors.bgDeep,
          borderTopColor: colors.border, borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontSize: 11, fontFamily: FONT.semibold },
        sceneStyle: { backgroundColor: colors.bg },
      } as any}
    >
      <Tabs.Screen name="home" options={{ title: 'Beranda', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan', tabBarButton: () => <ScanTab /> }} />
      <Tabs.Screen name="history" options={{ title: 'Aktivitas', tabBarIcon: icon('trophy', 'trophy-outline') }} />
      <Tabs.Screen name="reward" options={{ title: 'Reward', tabBarIcon: icon('gift', 'gift-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
