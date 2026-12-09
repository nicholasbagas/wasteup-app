import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { LogoDark } from '@/components/Logo';
import { Banner, Button, Field, Screen } from '@/components/ui';
import { isConfigured, UI_PREVIEW } from '@/lib/config';
import { supabase } from '@/lib/supabase';
import { colors, font, space } from '@/theme';
import { authErrorText } from '@/lib/authErrors';

export default function Login() {
  const [email, setEmail] = useState(UI_PREVIEW ? 'alya@contoh.id' : '');
  const [password, setPassword] = useState(UI_PREVIEW ? 'pratinjau123' : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setErr(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Masukkan email yang valid.');
    if (password.length < 8) return setErr('Password minimal 8 karakter.');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) setErr(authErrorText(error.message));
    else router.replace('/home');
  };

  return (
    <Screen bg={colors.bg}>
      <View style={{ alignItems: 'center', marginTop: space.lg, marginBottom: space.xl }}>
        <LogoDark size={84} tagline={false} />
        <Text style={[font.h2, { marginTop: space.lg }]}>Masuk ke akunmu</Text>
        <Text style={font.small}>Your Waste, Your <Text style={{ color: colors.gold, fontWeight: '700' }}>Value.</Text></Text>
      </View>
      {UI_PREVIEW ? (
        <Banner tone="info" icon="eye-outline" text="Pratinjau UI: tekan Masuk dengan akun contoh yang sudah terisi. Tidak ada server, semua data hanya contoh." />
      ) : null}
      {!isConfigured ? (
        <Banner tone="warning" icon="construct" text="Server WasteUp belum dikonfigurasi di build ini (EXPO_PUBLIC_SUPABASE_URL kosong). Login belum bisa dipakai, tetapi Mode Demo tetap tersedia." />
      ) : null}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="nama@email.com" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" placeholder="Minimal 8 karakter" error={err} />
      <Pressable onPress={() => router.push('/forgot')} style={{ alignSelf: 'flex-end', marginBottom: space.lg }}>
        <Text style={{ color: colors.secondary, fontWeight: '700' }}>Lupa password?</Text>
      </Pressable>
      <Button title="Masuk" onPress={submit} loading={busy} disabled={!isConfigured} big variant="gold" />
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: space.lg }}>
        <Text style={font.small}>Belum punya akun? </Text>
        <Pressable onPress={() => router.push('/register')}><Text style={{ color: colors.secondary, fontWeight: '700' }}>Daftar</Text></Pressable>
      </View>
      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.xl }} />
      <Button title="Coba Mode Demo (simulasi)" variant="ghost" icon="flask-outline" onPress={() => router.push('/demo')} />
      <Button title="Cara kerja mesin WasteUp" variant="ghost" icon="information-circle-outline" onPress={() => router.push('/how-it-works')} style={{ marginTop: space.sm }} />
    </Screen>
  );
}
