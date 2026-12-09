import React, { useState } from 'react';
import { Text } from '@/components/AppText';
import { Banner, Button, Field, Screen, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors, font, space } from '@/theme';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async () => {
    setErr(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr('Masukkan email yang valid.');
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    setBusy(false);
    if (error) setErr(error.message);
    else setDone(true);
  };
  return (
    <Screen bg={colors.white}>
      <TopBar title="Lupa password" />
      <Text style={[font.small, { marginBottom: space.lg }]}>Masukkan email akun kamu. Kami akan mengirim link untuk membuat password baru.</Text>
      {done ? <Banner tone="success" icon="mail" text="Jika email terdaftar, link reset password sudah dikirim. Cek kotak masuk dan folder spam." /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" error={err} />
      <Button title="Kirim link reset" onPress={submit} loading={busy} />
    </Screen>
  );
}
