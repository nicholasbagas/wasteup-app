import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Button, Field, Screen, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth, displayName } from '@/store/auth';
import { colors, font, space } from '@/theme';

export default function ProfileEdit() {
  const { profile, refreshProfile, session } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [avatar, setAvatar] = useState<string | null>(profile?.avatar_url ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    if (res.canceled || !res.assets?.[0]) return;
    const uid = session!.user.id;
    setBusy(true);
    try {
      const asset = res.assets[0];
      const ext = (asset.mimeType ?? 'image/jpeg').split('/')[1] ?? 'jpg';
      const bytes = await (await fetch(asset.uri)).arrayBuffer();
      const path = `${uid}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('avatars').upload(path, bytes, { contentType: asset.mimeType ?? 'image/jpeg', upsert: true });
      if (error) throw error;
      setAvatar(supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl);
    } catch (e: any) {
      setErr(`Gagal mengunggah foto: ${e?.message ?? e}`);
    }
    setBusy(false);
  };

  const save = async () => {
    setErr(null);
    const u = username.trim().toLowerCase();
    if (fullName.trim().length < 2) return setErr('Nama lengkap wajib diisi.');
    if (u && !/^[a-z0-9_.]{3,24}$/.test(u)) return setErr('Username 3–24 karakter: huruf kecil, angka, titik, garis bawah.');
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: fullName.trim(), username: u || null, avatar_url: avatar }).eq('id', session!.user.id);
    setBusy(false);
    if (error) return setErr(error.code === '23505' ? 'Username sudah dipakai.' : error.message);
    await refreshProfile();
    router.back();
  };

  return (
    <Screen>
      <TopBar title="Ubah profil" />
      <Pressable onPress={pick} style={{ alignSelf: 'center', alignItems: 'center', marginBottom: space.lg }}>
        {avatar ? <Image source={{ uri: avatar }} style={{ width: 96, height: 96, borderRadius: 48 }} /> : (
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 34, fontWeight: '900', color: colors.primary }}>{displayName(profile).charAt(0)}</Text>
          </View>
        )}
        <Text style={{ color: colors.primary, fontWeight: '700', marginTop: 8 }}>Ganti foto</Text>
      </Pressable>
      <Field label="Nama lengkap" value={fullName} onChangeText={setFullName} />
      <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" />
      <Field label="Email" value={profile?.email ?? session?.user.email ?? ''} editable={false} style={{ color: colors.textMuted }} error={err} />
      <Text style={[font.tiny, { marginBottom: space.lg }]}>Email tidak dapat diubah dari aplikasi.</Text>
      <Button title="Simpan" onPress={save} loading={busy} />
    </Screen>
  );
}
