import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text } from '@/components/AppText';
import { Banner, Button, Card, Screen, TopBar } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import { colors, space } from '@/theme';

export default function ClaimResult() {
  const p = useLocalSearchParams<{ points: string; bottles: string; sync: string; machine: string }>();
  const pending = p.sync === '1';
  return (
    <Screen>
      <TopBar title="Klaim poin" onBack={() => router.replace('/home')} />
      <Card style={{ alignItems: 'center', backgroundColor: colors.primary }}>
        <Ionicons name="gift" size={44} color={colors.white} />
        <Text style={{ color: '#CDEEDD', fontWeight: '700', marginTop: 8 }}>KLAIM BERHASIL DIVERIFIKASI</Text>
        <Text style={{ color: colors.white, fontSize: 40, fontWeight: '900' }}>+{fmtInt(Number(p.points))}</Text>
        <Text style={{ color: colors.white }}>{fmtInt(Number(p.bottles))} botol · {p.machine}</Text>
      </Card>
      {pending ? (
        <Banner tone="warning" icon="sync" text="Sesi sudah tertaut ke akunmu, tetapi data botol belum tiba dari mesin (mesin mungkin sempat offline). Poin akan masuk otomatis begitu mesin menyinkronkan datanya." />
      ) : (
        <Banner tone="success" icon="checkmark-circle" text="Poin sudah masuk ke Wallet. QR klaim ini tidak bisa dipakai lagi." />
      )}
      <Button title="Lihat poin saya" icon="wallet" onPress={() => router.replace('/points')} style={{ marginTop: space.md }} />
    </Screen>
  );
}
