import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { Text } from '@/components/AppText';
import { FilterChip, ProviderTile, StatusBadge } from '@/components/Brand';
import { Banner, Button, Card, Empty, Field, Screen, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtRp, REDEEM_STATUS } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Redemption } from '@/lib/types';
import { colors, font, space } from '@/theme';

type F = 'processing' | 'completed' | 'rejected';

/** Admin memproses penukaran: kirim saldo/voucher di luar aplikasi, lalu tandai Selesai (opsional kode) atau Tolak (poin kembali). */
export default function AdminRedemptions() {
  const [f, setF] = useState<F>('processing');
  const [rows, setRows] = useState<(Redemption & { profiles?: { full_name: string; email: string } })[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (k: F = f) => {
    const { data } = await supabase.from('redemptions').select('*').eq('status', k).order('created_at', { ascending: k === 'processing' }).limit(200);
    setRows((data as any[]) ?? []);
  }, [f]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (r: Redemption, kind: 'complete' | 'reject') => {
    setBusy(true);
    const { data, error } = kind === 'complete'
      ? await supabase.rpc('admin_complete_redemption', { p_id: r.id, p_code: code, p_note: note })
      : await supabase.rpc('admin_reject_redemption', { p_id: r.id, p_reason: note });
    setBusy(false);
    if (error || !data?.ok) return Alert.alert('Gagal', error?.message ?? data?.message ?? 'Tidak bisa memproses.');
    setOpen(null); setCode(''); setNote(''); load();
  };

  return (
    <Screen>
      <TopBar title="Penukaran poin" />
      <Banner tone="info" icon="information-circle" text="Kirim saldo e-wallet / kode voucher lewat kanal resmi mitra, lalu tandai Selesai. Tolak hanya dengan alasan jelas: poin pengguna otomatis dikembalikan penuh dan tercatat di log audit." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.md, flexGrow: 0 }}>
        {(['processing', 'completed', 'rejected'] as F[]).map((k) => <FilterChip key={k} label={REDEEM_STATUS[k].label} on={f === k} onPress={() => { setF(k); load(k); }} />)}
      </ScrollView>
      {rows.length === 0 ? <Empty icon="checkmark-done-outline" title="Tidak ada data" text="Tidak ada penukaran dengan status ini." /> : null}
      {rows.map((r) => {
        const s = r.reward_snapshot;
        return (
          <Card key={r.id} style={{ marginBottom: space.sm }} onPress={r.status === 'processing' ? () => { setOpen(open === r.id ? null : r.id); setCode(''); setNote(''); } : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <ProviderTile provider={s.provider} color={s.brand_color} size="sm" />
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { fontWeight: '700' }]}>{s.title}</Text>
                <Text style={font.tiny}>{fmtDateTime(r.created_at)} · {fmtInt(r.points)} poin</Text>
                <Text selectable style={{ color: colors.text, fontSize: 13 }}>{s.target_kind === 'phone' ? 'No. HP' : 'Email'}: {r.target}</Text>
              </View>
              <StatusBadge label={REDEEM_STATUS[r.status].label} tone={REDEEM_STATUS[r.status].tone} />
            </View>
            {r.admin_note || r.voucher_code ? <Text style={[font.tiny, { marginTop: 6 }]}>{r.voucher_code ? `Kode: ${r.voucher_code} · ` : ''}{r.admin_note ?? ''}</Text> : null}
            {open === r.id ? (
              <View style={{ marginTop: space.md }}>
                <Text style={[font.small, { marginBottom: space.sm }]}>Nilai: {fmtRp(s.nominal_rp)} ke {s.provider}.</Text>
                {s.category === 'voucher' ? <Field label="Kode voucher (opsional bila dikirim via email)" value={code} onChangeText={setCode} autoCapitalize="characters" /> : null}
                <Field label="Catatan (wajib ≥10 karakter bila menolak)" value={note} onChangeText={setNote} placeholder="mis. saldo terkirim 12.05 / nomor tidak terdaftar" />
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button title="Tandai Selesai" icon="checkmark" onPress={() => act(r, 'complete')} loading={busy} style={{ flex: 1 }} />
                  <Button title="Tolak" icon="close" variant="danger" onPress={() => act(r, 'reject')} disabled={busy || note.trim().length < 10} style={{ flex: 1 }} />
                </View>
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
