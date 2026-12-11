import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Card, Empty, Screen, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt, LEDGER_LABEL } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { LedgerRow } from '@/lib/types';
import { usePrefs } from '@/store/prefs';
import { colors, font, space } from '@/theme';

interface Campaign { id: string; campaign_name: string; multiplier: number; end_date: string }

export default function Notifications() {
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const showCampaigns = usePrefs((s) => s.notifyCampaigns);
  useFocusEffect(useCallback(() => {
    (async () => {
      const now = new Date().toISOString();
      const [{ data: l }, { data: c }] = await Promise.all([
        supabase.from('point_ledger').select('*').order('created_at', { ascending: false }).order('seq', { ascending: false }).limit(20),
        supabase.from('campaigns').select('id, campaign_name, multiplier, end_date').eq('active_status', true).lte('start_date', now).gte('end_date', now),
      ]);
      setLedger((l as LedgerRow[]) ?? []);
      setCampaigns((c as Campaign[]) ?? []);
    })();
  }, []));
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
