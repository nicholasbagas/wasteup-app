import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, shadow } from '@/theme';

function ScanButton() {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scan mesin"
      onPress={() => router.push('/scanner')}
      style={{ top: -18, alignItems: 'center', justifyContent: 'center', flex: 1 }}
    >
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white, ...shadow }}>
        <Ionicons name="scan" size={30} color={colors.white} />
      </View>
      <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '800', marginTop: 2 }}>Scan</Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { height: 66, paddingBottom: 8, paddingTop: 6, borderTopColor: colors.border },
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
