import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text } from '@/components/AppText';
import { Banner, Button, Field, Screen, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors, font, space } from '@/theme';
import { authErrorText } from '@/lib/authErrors';

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setErr(null);
    const u = username.trim().toLowerCase();
    if (fullName.trim().length < 2) return setErr('Nama lengkap wajib diisi.');
    if (!/^[a-z0-9_.]{3,24}$/.test(u)) return setErr('Username 3–24 karakter: huruf kecil, angka, titik, garis bawah.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Masukkan email yang valid.');
    if (password.length < 8) return setErr('Password minimal 8 karakter.');
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: fullName.trim(), username: u }, emailRedirectTo: 'wasteup://login' },
    });
    setBusy(false);
    if (error) return setErr(authErrorText(error.message));
    if (data.session) router.replace('/home');
    else setSent(true);
  };

  if (sent) {
    return (
      <Screen bg={colors.white}>
        <TopBar title="Verifikasi email" />
        <Banner tone="success" icon="mail" text={`Kami mengirim link verifikasi ke ${email.trim()}. Buka email tersebut, klik link-nya, lalu kembali dan masuk.`} />
        <Button title="Ke halaman masuk" onPress={() => router.replace('/login')} />
      </Screen>
    );
  }
  return (
    <Screen bg={colors.white}>
      <TopBar title="Daftar akun" />
      <Text style={[font.small, { marginBottom: space.lg }]}>Kami hanya meminta data yang diperlukan untuk akun dan poin kamu.</Text>
      <Field label="Nama lengkap" value={fullName} onChangeText={setFullName} autoComplete="name" placeholder="Nicholas" />
      <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="nicholas" />
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Minimal 8 karakter" error={err} />
      <Button title="Daftar" onPress={submit} loading={busy} big />
    </Screen>
  );
}
