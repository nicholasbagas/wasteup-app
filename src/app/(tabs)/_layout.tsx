import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadow } from '@/theme';

function ScanButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scan mesin"
      onPress={() => router.push('/scanner')}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-start', marginTop: -22 }}
    >
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white, ...shadow }}>
        <Ionicons name="scan" size={30} color={colors.white} />
      </View>
      <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800', marginTop: 2 }}>Scan</Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  // Android SDK 58 selalu edge-to-edge: tab bar harus memberi ruang untuk bar navigasi/gestur sistem,
  // kalau tidak ikon & label tertutup atau terpotong.
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 8);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { height: 58 + bottom, paddingBottom: bottom, paddingTop: 6, borderTopColor: colors.border, overflow: 'visible' },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color as string} /> }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet', tabBarIcon: ({ color, size }) => <Ionicons name="wallet" size={size} color={color as string} /> }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan', tabBarButton: () => <ScanButton /> }} />
      <Tabs.Screen name="history" options={{ title: 'Riwayat', tabBarIcon: ({ color, size }) => <Ionicons name="time" size={size} color={color as string} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color as string} /> }} />
    </Tabs>
  );
}
