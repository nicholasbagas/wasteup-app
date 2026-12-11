import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Card, Pill, Screen, SectionTitle, Stat } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtWeight } from '@/lib/format';
import { displayName, useAuth } from '@/store/auth';
import { useWallet } from '@/store/wallet';
import { colors, font, space } from '@/theme';
import type { IconName } from '@/components/ui';

function Item({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
      <Text style={[font.body, { flex: 1, marginLeft: space.md, color: danger ? colors.danger : colors.text, fontWeight: '600' }]}>{label}</Text>
      {!danger ? <Ionicons name="chevron-forward" size={18} color={colors.textFaint} /> : null}
    </Pressable>
  );
}

export default function Profile() {
  const { profile, isAdmin, signOut, session } = useAuth();
  const wallet = useWallet((s) => s.wallet);
  return (
    <Screen>
      <Text style={[font.h1, { marginBottom: space.lg }]}>Profil</Text>
      <Card style={{ alignItems: 'center' }}>
        {profile?.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={{ width: 84, height: 84, borderRadius: 42 }} />
        ) : (
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 32, fontWeight: '900', color: colors.primary }}>{displayName(profile).charAt(0).toUpperCase()}</Text>
          </View>
        )}
        <Text style={[font.h2, { marginTop: space.md }]}>{displayName(profile)}</Text>
        <Text style={font.small}>@{profile?.username ?? 'belum-diatur'} · {profile?.email ?? session?.user.email}</Text>
        <Text style={font.tiny}>Bergabung {fmtDateTime(profile?.created_at)}</Text>
        {isAdmin ? <View style={{ marginTop: space.sm }}><Pill label="Administrator" tone="blue" icon="shield-checkmark" /></View> : null}
      </Card>
      <SectionTitle title="Statistik pribadi" />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat icon="wallet" label="Saldo poin" value={fmtInt(wallet?.balance)} />
        <Stat icon="water" label="Botol" value={fmtInt(wallet?.total_bottles)} />
        <Stat icon="barbell" label="Berat" value={fmtWeight(wallet?.total_weight_g)} />
      </View>
      <SectionTitle title="Akun" />
      <Card style={{ paddingVertical: 0 }}>
        <Item icon="trophy-outline" label="Riwayat aktivitas" onPress={() => router.push('/history')} />
        <Item icon="car-outline" label="Riwayat penjemputan" onPress={() => router.push('/pickups')} />
        <Item icon="podium-outline" label="Peringkat & dampak" onPress={() => router.push('/leaderboard')} />
        <Item icon="create-outline" label="Ubah profil" onPress={() => router.push('/profile-edit')} />
        <Item icon="settings-outline" label="Pengaturan & privasi" onPress={() => router.push('/settings')} />
        <Item icon="information-circle-outline" label="Cara kerja WasteUp" onPress={() => router.push('/how-it-works')} />
        <Item icon="leaf-outline" label="Panduan memilah botol" onPress={() => router.push('/guide')} />
        <Item icon="location-outline" label="Lokasi mesin" onPress={() => router.push('/machines')} />
        <Item icon="flask-outline" label="Mode Demo (simulasi)" onPress={() => router.push('/demo')} />
        <Item icon="help-buoy-outline" label="Pusat bantuan" onPress={() => router.push('/help')} />
        <Item icon="school-outline" label="Tentang WasteUp" onPress={() => router.push('/about')} />
        {isAdmin ? <Item icon="shield-checkmark-outline" label="Dashboard administrator" onPress={() => router.push('/admin')} /> : null}
        <Item icon="log-out-outline" label="Keluar" danger onPress={() => Alert.alert('Keluar dari akun?', '', [
          { text: 'Batal', style: 'cancel' },
          { text: 'Keluar', style: 'destructive', onPress: async () => { await signOut(); router.replace('/login'); } },
        ])} />
      </Card>
      <Text style={[font.tiny, { textAlign: 'center', marginTop: space.lg }]}>WasteUp v1.0.0 · Your Waste, Your Value.</Text>
    </Screen>
  );
}
