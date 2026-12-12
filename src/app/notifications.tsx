import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Card, Empty, Screen, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt, LEDGER_LABEL } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { LedgerRow, Redemption } from '@/lib/types';
import { usePrefs } from '@/store/prefs';
import { colors, font, space } from '@/theme';

interface Campaign { id: string; campaign_name: string; multiplier: number; end_date: string }

export default function Notifications() {
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [done, setDone] = useState<Redemption[]>([]);
  const [seenBefore, setSeenBefore] = useState<string | null>(null);
  const showCampaigns = usePrefs((s) => s.notifyCampaigns);
  const setPrefs = usePrefs((s) => s.set);
  useFocusEffect(useCallback(() => {
    (async () => {
      const now = new Date().toISOString();
      // Simpan batas "sudah dilihat" lama untuk menandai yang baru, lalu tandai semuanya dilihat.
      setSeenBefore(usePrefs.getState().notifSeenAt);
      setPrefs({ notifSeenAt: now });
      const [{ data: l }, { data: c }, { data: rd }] = await Promise.all([
        supabase.from('point_ledger').select('*').order('created_at', { ascending: false }).order('seq', { ascending: false }).limit(20),
        supabase.from('campaigns').select('id, campaign_name, multiplier, end_date').eq('active_status', true).lte('start_date', now).gte('end_date', now),
        supabase.from('redemptions').select('*').order('created_at', { ascending: false }).limit(20),
      ]);
      setDone(((rd as Redemption[]) ?? []).filter((r) => r.status !== 'processing' && r.processed_at)
        .sort((a, b) => (a.processed_at! < b.processed_at! ? 1 : -1)));
      setLedger((l as LedgerRow[]) ?? []);
      setCampaigns((c as Campaign[]) ?? []);
    })();
  }, [setPrefs]));
  return (
    <Screen>
      <TopBar title="Notifikasi" />
      {showCampaigns && campaigns.map((c) => (
        <Card key={c.id} style={{ backgroundColor: colors.warningBg, marginBottom: space.sm }}>
          <Text style={{ fontWeight: '800', color: colors.warning }}>KAMPANYE AKTIF · poin × {c.multiplier}</Text>
          <Text style={font.body}>{c.campaign_name}</Text>
          <Text style={font.tiny}>Berakhir {fmtDateTime(c.end_date)}</Text>
        </Card>
      ))}
      {done.length ? (
        <Card style={{ paddingVertical: 4, marginBottom: space.sm }}>
          {done.map((r) => {
            const ok = r.status === 'completed';
            const isNew = !seenBefore || r.processed_at! > seenBefore;
            return (
              <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Ionicons name={ok ? 'checkmark-circle' : 'arrow-undo-circle'} size={22} color={ok ? colors.secondary : colors.danger} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={[font.body, { fontWeight: '700' }]} onPress={() => router.push({ pathname: '/redemption/[id]', params: { id: r.id } })}>
                    {ok ? `${r.reward_snapshot.title} sudah dikirim` : `Penukaran ditolak · ${fmtInt(r.points)} poin dikembalikan`}
                  </Text>
                  <Text style={font.tiny}>{fmtDateTime(r.processed_at!)}{r.admin_note ? ` · ${r.admin_note}` : ''}</Text>
                </View>
                {isNew ? <View style={{ backgroundColor: colors.goldBg, borderRadius: 99, paddingHorizontal: 8, marginLeft: 6 }}><Text style={{ color: colors.goldLight, fontSize: 11, fontWeight: '800' }}>BARU</Text></View> : null}
              </View>
            );
          })}
        </Card>
      ) : null}
      <Card style={{ paddingVertical: 4 }}>
        {ledger.length === 0 ? <Empty icon="notifications-off-outline" title="Belum ada notifikasi" /> : ledger.map((r) => (
          <View key={r.id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={[font.body, { fontWeight: '700' }]} onPress={() => router.push({ pathname: '/transaction/[id]', params: r.transaction_type === 'deposit' || r.transaction_type === 'claim' ? { id: r.reference_id } : { id: r.id, ledger: '1' } })}>
              {r.points_change > 0 ? `+${fmtInt(r.points_change)} poin` : `${fmtInt(r.points_change)} poin`} · {LEDGER_LABEL[r.transaction_type]}
            </Text>
            <Text style={font.tiny}>{fmtDateTime(r.created_at)}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
