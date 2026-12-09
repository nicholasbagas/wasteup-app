import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { SuccessHero } from '@/components/SuccessHero';
import { Banner, Screen } from '@/components/ui';
import { fmtInt } from '@/lib/format';
import { space } from '@/theme';

/** Hasil klaim QR (sudah diverifikasi server sebelum layar ini dibuka). */
export default function ClaimResult() {
  const p = useLocalSearchParams<{ points: string; bottles: string; sync: string; machine: string }>();
  const pending = p.sync === '1';
  const pts = Number(p.points) || 0;
  return (
    <Screen>
      <View style={{ paddingTop: space.lg }}>
        <SuccessHero
          title={pending ? 'Klaim Tertaut' : 'Klaim Berhasil!'}
          points={pending ? null : pts}
          detailTitle={`${fmtInt(Number(p.bottles))} Botol Diterima`}
          detailText={p.machine ? `Mesin ${p.machine}` : 'Mesin WasteUp'}
          note={pending ? undefined : 'Poin sudah masuk ke saldomu. QR klaim ini tidak bisa dipakai lagi.'}
          primary="Lihat Detail Poin"
          onPrimary={() => router.replace('/points')}
          onHome={() => router.replace('/home')}
        />
        {pending ? (
          <Banner tone="warning" icon="sync" text="Sesi sudah tertaut ke akunmu, tetapi data botol belum tiba dari mesin (mesin mungkin sempat offline). Poin akan masuk otomatis begitu mesin menyinkronkan datanya." />
        ) : null}
      </View>
    </Screen>
  );
}
