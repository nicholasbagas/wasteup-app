import { useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/AppText';
import { Card, Empty, Screen, TopBar } from '@/components/ui';
import { fmtDateTime, fmtInt } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { colors, font } from '@/theme';

export default function AdminAudit() {
  const [rows, setRows] = useState<any[]>([]);
  useFocusEffect(useCallback(() => {
    supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(200).then(({ data }) => setRows(data ?? []));
  }, []));
  return (
    <Screen>
      <TopBar title="Log audit" />
      <Card style={{ paddingVertical: 4 }}>
        {rows.length === 0 ? <Empty icon="document-text-outline" title="Belum ada catatan" /> : rows.map((r) => (
          <View key={r.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={[font.body, { fontWeight: '700' }]}>{r.action} · {r.target_table}{r.points_change ? ` · ${r.points_change > 0 ? '+' : ''}${fmtInt(r.points_change)} poin` : ''}</Text>
            <Text style={font.small}>{r.reason}</Text>
            <Text style={font.tiny}>{fmtDateTime(r.created_at)} · admin {String(r.admin_id ?? '-').slice(0, 8)}{r.target_user ? ` · pengguna ${String(r.target_user).slice(0, 8)}` : ''}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
