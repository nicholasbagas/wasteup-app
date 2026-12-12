import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable } from 'react-native';
import { Text } from '@/components/AppText';
import { colors, space } from '@/theme';

/** Prinsip "pilah dari sumber": setiap botol ditolak diberi jalan untuk belajar memilah dengan benar. */
export function GuideLink() {
  return (
    <Pressable onPress={() => router.push('/guide')} accessibilityRole="link" accessibilityLabel="Kenapa ada botol ditolak? Buka Panduan memilah botol"
      style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border, minHeight: 44 }}>
      <Ionicons name="book-outline" size={18} color={colors.secondary} />
      <Text style={{ color: colors.secondary, fontWeight: '700', fontSize: 13, marginLeft: 8, flex: 1 }}>Kenapa ada botol ditolak? Lihat Panduan memilah</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.secondary} />
    </Pressable>
  );
}
