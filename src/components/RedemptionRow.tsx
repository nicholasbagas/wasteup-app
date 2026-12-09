import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { ProviderTile, StatusBadge } from '@/components/Brand';
import { fmtDateTime, fmtInt, REDEEM_STATUS } from '@/lib/format';
import type { Redemption } from '@/lib/types';
import { colors, font } from '@/theme';

export function RedemptionRow({ r, last }: { r: Redemption; last?: boolean }) {
  const st = REDEEM_STATUS[r.status];
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/redemption/[id]', params: { id: r.id } })}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}>
      <ProviderTile provider={r.reward_snapshot.provider} color={r.reward_snapshot.brand_color} size="sm" />
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { fontWeight: '700' }]} numberOfLines={1}>{r.reward_snapshot.title}</Text>
        <Text style={font.tiny}>{fmtDateTime(r.created_at)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Text style={{ color: r.status === 'rejected' ? colors.textMuted : colors.danger, fontWeight: '800' }}>−{fmtInt(r.points)}</Text>
        <StatusBadge label={st.label} tone={st.tone} />
      </View>
    </Pressable>
  );
}
