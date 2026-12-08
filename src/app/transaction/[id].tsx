import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { Banner, Card, Empty, Loading, Pill, Row, Screen, TopBar } from '@/components/ui';
import { bottleLabel, fmtDateTime, fmtDec, fmtInt, fmtVolume, fmtWeight, LEDGER_LABEL, STATUS_LABEL } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Deposit, LedgerRow } from '@/lib/types';
import { colors, font, space } from '@/theme';

export default function TransactionDetail() {
  const { id, ledger } = useLocalSearchParams<{ id: string; ledger?: string }>();
  const [dep, setDep] = useState<Deposit | null>(null);
  const [led, setLed] = useState<LedgerRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (ledger) {
        const { data } = await supabase.from('point_ledger').select('*').eq('id', id).maybeSingle();
        setLed((data as LedgerRow) ?? null);
      } else {
        const [{ data: d }, { data: l }] = await Promise.all([
          supabase.from('deposits').select('*, machines(machine_name, machine_code), products(product_name)').eq('id', id).maybeSingle(),
          supabase.from('point_ledger').select('*').eq('reference_id', id).maybeSingle(),
        ]);
        setDep((d as Deposit) ?? null);
        setLed((l as LedgerRow) ?? null);
      }
      setLoading(false);
    })();
  }, [id, ledger]);

  if (loading) return <Screen><TopBar title="Detail transaksi" /><Loading /></Screen>;
  if (!dep && !led) return <Screen><TopBar title="Detail transaksi" /><Empty icon="alert-circle-outline" title="Transaksi tidak ditemukan" /></Screen>;

  if (!dep && led) {
    return (
      <Screen>
        <TopBar title="Detail transaksi" />
        <Card>
          <Text style={[font.h2, { color: led.points_change > 0 ? colors.primary : colors.danger }]}>{led.points_change > 0 ? '+' : ''}{fmtInt(led.points_change)} poin</Text>
          <Row label="Jenis" value={LEDGER_LABEL[led.transaction_type]} />
          <Row label="ID transaksi" value={led.id} mono />
          <Row label="Waktu" value={fmtDateTime(led.created_at)} />
          <Row label="Saldo setelahnya" value={fmtInt(led.balance_after)} />
          <Row label="Catatan" value={led.note ?? '-'} />
        </Card>
      </Screen>
    );
  }

  const d = dep!;
  const tone = d.status === 'success' ? 'green' : d.status === 'rejected' ? 'red' : 'yellow';
  return (
    <Screen>
      <TopBar title="Detail transaksi" />
      <Card style={{ alignItems: 'center' }}>
        <Pill label={STATUS_LABEL[d.status] ?? d.status} tone={tone} />
        <Text style={[font.h1, { color: d.accepted ? colors.primary : colors.danger, marginTop: space.sm }]}>{d.accepted ? `+${d.points}` : '0'} poin</Text>
        <Text style={font.small}>{bottleLabel({ ...d, product_name: d.products?.product_name })}</Text>
      </Card>
      {!d.accepted ? <Banner tone="danger" icon="close-circle" text={`Ditolak: ${d.rejection_reason ?? 'tidak memenuhi kriteria'}. Botol ditolak tidak mendapat poin.`} /> : null}
      {d.status === 'pending' ? <Banner tone="warning" icon="hourglass" text="Botol diterima mesin dari sesi tanpa akun; poin menunggu klaim." /> : null}
      <Card style={{ marginTop: space.md }}>
        <Row label="ID transaksi" value={d.id} mono />
        <Row label="ID lokal mesin" value={d.local_id} mono />
        <Row label="ID sesi" value={d.session_id} mono />
        <Row label="Mesin" value={`${d.machines?.machine_name ?? '-'} (${d.machines?.machine_code ?? ''})`} />
        <Row label="Waktu transaksi" value={fmtDateTime(d.created_at)} />
        <Row label="Jenis botol" value={bottleLabel({ ...d, product_name: d.products?.product_name })} />
        <Row label="Material" value={d.material ?? '-'} />
        <Row label="Berat terukur" value={fmtWeight(d.weight_g)} />
        <Row label="Berat dihitung" value={d.weight_used_g != null ? fmtWeight(d.weight_used_g) : '-'} />
        <Row label="Volume" value={d.volume_ml ? fmtVolume(d.volume_ml) : '-'} />
        <Row label="Barcode" value={d.barcode_read ? `Terbaca (${d.barcode})` : 'Tidak terbaca (ukuran dari ToF)'} />
        <Row label="Faktor barcode" value={fmtDec(d.barcode_factor)} />
        <Row label="Pengali kampanye" value={`× ${fmtDec(d.campaign_multiplier)}`} />
        <Row label="Status transaksi" value={STATUS_LABEL[d.status] ?? d.status} />
        {led ? <Row label="Saldo setelahnya" value={fmtInt(led.balance_after)} /> : null}
      </Card>
      {d.accepted && d.weight_used_g != null && d.volume_ml ? (
        <Card style={{ marginTop: space.md }}>
          <Text style={font.h3}>Cara poin dihitung (server)</Text>
          <Text style={[font.small, { marginTop: 6, fontFamily: 'monospace' }]}>
            ({fmtDec(d.weight_used_g)} g × 1 + {fmtInt(d.volume_ml)} ml ÷ 100 × 2) × {fmtDec(d.barcode_factor)} × {fmtDec(d.campaign_multiplier)}
          </Text>
          <Text style={[font.small, { marginTop: 4 }]}>= {fmtDec((Number(d.weight_used_g) + (d.volume_ml / 100) * 2) * d.barcode_factor * d.campaign_multiplier)} → dibulatkan, batas 1–120 = <Text style={{ fontWeight: '800', color: colors.primary }}>{d.points} poin</Text></Text>
        </Card>
      ) : null}
    </Screen>
  );
}
