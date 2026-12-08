import { Stack } from 'expo-router';
import React from 'react';
import { Empty, Screen, TopBar } from '@/components/ui';
import { useAuth } from '@/store/auth';

/**
 * Tampilan admin hanya muncul bila server menyatakan akun ini admin (rpc is_admin).
 * Keamanan sebenarnya ada di server: RLS + fungsi SECURITY DEFINER memeriksa is_admin().
 */
export default function AdminLayout() {
  const isAdmin = useAuth((s) => s.isAdmin);
  if (!isAdmin) {
    return <Screen><TopBar title="Administrator" /><Empty icon="lock-closed" title="Khusus administrator" text="Akun ini tidak memiliki hak akses administrator." /></Screen>;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}
