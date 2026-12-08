import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Banner, Button, Card, Empty, Screen, SectionTitle, Stat } from '@/components/ui';
import { fmtDateTime, fmtInt, fmtWeight, LEDGER_LABEL } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { LedgerRow } from '@/lib/types';
import { useWallet } from '@/store/wallet';
import { colors, font, radius, shadow, space } from '@/theme';

const PAGE = 30;

export default function WalletScreen() {
  const wallet = useWallet((s) => s.wallet);
  const sync = useWallet((s) => s.sync);
  const version = useWallet((s) => s.version);
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [more, setMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (from = 0) => {
    const { data } = await supabase.from('point_ledger').select('*').order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    const list = (data as LedgerRow[]) ?? [];
    setRows((prev) => (from === 0 ? list : [...prev, ...list]));
    setMore(list.length === PAGE);
  }, []);
  useFocusEffect(useCallback(() => { load(0); }, [load, version]));

  return (
    <Screen refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await Promise.all([load(0), useWallet.getState().load()]); setRefreshing(false); }}>
      <Text style={[font.h1, { marginBottom: space.lg }]}>Wallet</Text>
      {sync === 'offline' ? <Banner tone="warning" icon="cloud-offline" text="Menunggu sinkronisasi. Tarik ke bawah untuk memuat ulang saldo dari server." /> : null}
      <View style={{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, overflow: 'hidden', ...shadow }}>
        <View style={{ position: 'absolute', right: -30, top: -30, width: 140, height: 140, borderRadius: 70, backgroundColor: colors.secondary, opacity: 0.35 }} />
        <View style={{ position: 'absolute', right: 40, bottom: -50, width: 110, height: 110, borderRadius: 55, backgroundColor: colors.secondary, opacity: 0.2 }} />
        <Text style={{ color: '#CDEEDD', fontWeight: '700', letterSpacing: 1 }}>SALDO WASTEUP</Text>
        <Text style={{ color: colors.white, fontSize: 44, fontWeight: '900', marginTop: 4 }}>{wallet ? fmtInt(wallet.balance) : '–'} <Text style={{ fontSize: 20 }}>Poin</Text></Text>
        <View style={{ flexDirection: 'row', marginTop: space.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CDEEDD', fontSize: 12 }}>Total poin masuk</Text>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 16 }}>+{fmtInt(wallet?.total_earned)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CDEEDD', fontSize: 12 }}>Total poin keluar</Text>
            <Text style={{ color: colors.white, fontWeight: '800', fontSize: 16 }}>−{fmtInt(wallet?.total_spent)}</Text>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
        <Stat icon="water" label="Total botol disetor" value={fmtInt(wallet?.total_bottles)} />
        <Stat icon="barbell" label="Total berat terkumpul" value={fmtWeight(wallet?.total_weight_g)} />
      </View>
      <Card style={{ marginTop: space.md, padding: space.md, flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons name="gift-outline" size={22} color={colors.textMuted} />
        <Text style={[font.small, { flex: 1, marginLeft: space.md }]}>
          Penukaran poin belum dibuka. Fitur ini baru diaktifkan setelah aturan hadiah ditetapkan pengelola WasteUp. Poin tidak dikonversi otomatis menjadi uang.
        </Text>
      </Card>
      <Text style={[font.tiny, { marginTop: space.sm }]}>Poin diperoleh dari setiap penyetoran botol yang berhasil diverifikasi server. Setiap perubahan saldo tercatat permanen di ledger.</Text>

      <SectionTitle title="Riwayat transaksi poin" />
      <Card style={{ paddingVertical: 4 }}>
        {rows.length === 0 ? <Empty icon="receipt-outline" title="Belum ada transaksi" text="Poin pertamamu akan muncul di sini." /> : rows.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => router.push(r.transaction_type === 'deposit' || r.transaction_type === 'claim'
              ? { pathname: '/transaction/[id]', params: { id: r.reference_id } }
              : { pathname: '/transaction/[id]', params: { id: r.id, ledger: '1' } })}
            style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{LEDGER_LABEL[r.transaction_type]}</Text>
              <Text style={font.tiny}>{fmtDateTime(r.created_at)}{r.note ? ` · ${r.note}` : ''}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontWeight: '800', fontSize: 16, color: r.points_change > 0 ? colors.primary : colors.danger }}>
                {r.points_change > 0 ? '+' : ''}{fmtInt(r.points_change)}
              </Text>
              <Text style={font.tiny}>Saldo: {fmtInt(r.balance_after)}</Text>
            </View>
          </Pressable>
        ))}
      </Card>
      {more && rows.length > 0 ? <Button title="Muat lebih banyak" variant="ghost" onPress={() => load(rows.length)} style={{ marginTop: space.md }} /> : null}
    </Screen>
  );
}
