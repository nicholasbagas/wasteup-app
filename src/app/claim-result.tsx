import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { GuideLink } from '@/components/GuideLink';
import { SuccessHero } from '@/components/SuccessHero';
import { Banner, Screen } from '@/components/ui';
import { fmtDateTime, fmtInt } from '@/lib/format';
import { colors, radius, space } from '@/theme';

type Item = { volume_ml: number | null; weight_g: number | null; material: string | null; barcode_read: boolean; accepted: boolean; points: number; rejection_reason: string | null };

/** Hasil klaim QR struk / QR klaim (sudah diverifikasi dan dihitung server sebelum layar ini dibuka). */
export default function ClaimResult() {
  const p = useLocalSearchParams<{ mode?: string; points: string; bottles: string; rejected?: string; sync: string; machine: string; location?: string; rid?: string; items?: string }>();
  const receipt = p.mode === 'receipt';
  const pending = p.sync === '1';
  const pts = Number(p.points) || 0;
  const rejected = Number(p.rejected) || 0;
  const items = useMemo<Item[]>(() => { try { return JSON.parse(p.items ?? '[]'); } catch { return []; } }, [p.items]);
  const nothing = receipt && pts === 0;
  const rows: [string, string][] = [
    ['Tanggal', fmtDateTime(new Date().toISOString())],
    ['Mesin', p.machine || 'Mesin WasteUp'],
    ...(receipt && p.location ? [['Lokasi', p.location] as [string, string]] : []),
    ['Jumlah', `${fmtInt(Number(p.bottles))} botol diterima${rejected ? ` · ${rejected} ditolak server` : ''}`],
    ...(receipt && p.rid ? [['ID struk', p.rid] as [string, string]] : []),
  ];
  return (
    <Screen>
      <View style={{ paddingTop: space.lg }}>
        <SuccessHero
          title={pending ? 'Klaim Tertaut' : nothing ? 'Struk Diperiksa' : receipt ? 'Setoran Berhasil!' : 'Klaim Berhasil!'}
          lead={pending || nothing ? undefined : 'Kamu mendapatkan'}
          points={pending || nothing ? null : pts}
          visual={pending || nothing ? 'check' : 'gift'}
          rows={rows}
          status={pending ? { label: 'Menunggu data mesin', tone: 'gold' } : nothing ? { label: 'Tidak ada poin', tone: 'gold' } : { label: 'Dikonfirmasi server', tone: 'green' }}
          note={pending ? undefined : receipt
            ? 'Poin dihitung ulang oleh server dari data botol di QR. QR struk ini tidak bisa dipakai lagi.'
            : 'Poin sudah masuk ke saldomu. QR klaim ini tidak bisa dipakai lagi.'}
          primary="Lihat Dompet Poin"
          onPrimary={() => router.replace('/points')}
          onHome={() => router.replace('/home')}
        >
          {receipt && items.length ? (
            <View style={{ alignSelf: 'stretch', backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space.lg, marginTop: space.md }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: space.sm }}>Rincian botol</Text>
              {items.map((b, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                  <Ionicons name={b.accepted ? 'checkmark-circle' : 'close-circle'} size={18} color={b.accepted ? colors.primary : colors.danger} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
                      {b.material ?? 'Botol'} {b.volume_ml ? `${fmtInt(b.volume_ml)} ml` : ''} · {String(b.weight_g ?? '-').replace('.', ',')} g
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                      {b.accepted ? (b.barcode_read ? 'Barcode terbaca' : 'Ukuran dari sensor (tanpa barcode, faktor 0,5)') : b.rejection_reason ?? 'Ditolak'}
                    </Text>
                  </View>
                  <Text style={{ color: b.accepted ? colors.gold : colors.textMuted, fontWeight: '800', fontSize: 15 }}>{b.accepted ? `+${b.points}` : '0'}</Text>
                </View>
              ))}
              {items.some((b) => !b.accepted) ? <GuideLink /> : null}
            </View>
          ) : null}
        </SuccessHero>
        {pending ? (
          <Banner tone="warning" icon="sync" text="Sesi sudah tertaut ke akunmu, tetapi data botol belum tiba dari mesin (mesin mungkin sempat offline). Poin akan masuk otomatis begitu mesin menyinkronkan datanya." />
        ) : null}
      </View>
    </Screen>
  );
}

