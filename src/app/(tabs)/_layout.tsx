import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, View } from 'react-native';
import { FONT, Text } from '@/components/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadow } from '@/theme';

function ScanButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scan QR mesin"
      onPress={() => router.push('/scanner')}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-start', marginTop: -22 }}
    >
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white, ...shadow }}>
        <Ionicons name="scan" size={30} color={colors.white} />
      </View>
      <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800', marginTop: 2 }}>Scan QR</Text>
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
        tabBarLabelStyle: { fontSize: 11, fontFamily: FONT.bold },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color as string} /> }} />
      <Tabs.Screen name="history" options={{ title: 'Riwayat', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'time' : 'time-outline'} size={size} color={color as string} /> }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan QR', tabBarButton: () => <ScanButton /> }} />
      <Tabs.Screen name="reward" options={{ title: 'Reward', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'gift' : 'gift-outline'} size={size} color={color as string} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color as string} /> }} />
    </Tabs>
  );
}
