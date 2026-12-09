import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { SuccessHero } from '@/components/SuccessHero';
import { Banner, Screen } from '@/components/ui';
import { fmtDateTime, fmtInt } from '@/lib/format';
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
          lead={pending ? undefined : 'Kamu mendapatkan'}
          points={pending ? null : pts}
          visual={pending ? 'check' : 'gift'}
          rows={[
            ['Tanggal', fmtDateTime(new Date().toISOString())],
            ['Mesin', p.machine || 'Mesin WasteUp'],
            ['Jumlah', `${fmtInt(Number(p.bottles))} botol`],
          ]}
          status={pending ? { label: 'Menunggu data mesin', tone: 'gold' } : { label: 'Berhasil', tone: 'green' }}
          note={pending ? undefined : 'Poin sudah masuk ke saldomu. QR klaim ini tidak bisa dipakai lagi.'}
          primary="Lihat Point Wallet"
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
