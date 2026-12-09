import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { bottleLabel, fmtDateTime, fmtVolume, fmtWeight, STATUS_LABEL } from '@/lib/format';
import { colors, font } from '@/theme';

export interface DepositLike {
  id: string;
  accepted: boolean;
  points: number;
  status?: string;
  volume_ml?: number | null;
  weight_g?: number | null;
  material?: string | null;
  rejection_reason?: string | null;
  created_at: string;
  barcode_read?: boolean;
  product_name?: string | null;
  machine_name?: string | null;
  title?: string;
}

export function DepositRow({ d, onPress, compact }: { d: DepositLike; onPress?: () => void; compact?: boolean }) {
  const pending = d.status === 'pending' || d.status === 'awaiting_sync';
  const tone = !d.accepted ? colors.danger : pending ? colors.warning : colors.primary;
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 }, pressed && { opacity: 0.7 }]}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: d.accepted ? colors.mint : colors.dangerBg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={d.accepted ? 'water-outline' : 'close'} size={20} color={tone} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { fontWeight: '700' }]} numberOfLines={1}>{d.title ?? bottleLabel(d)}</Text>
        <Text style={font.tiny} numberOfLines={1}>
          {d.accepted
            ? `${fmtWeight(d.weight_g)} · ${fmtVolume(d.volume_ml)}${d.barcode_read === false ? ' · tanpa barcode' : ''}`
            : d.rejection_reason ?? 'Ditolak'}
          {!compact ? ` · ${fmtDateTime(d.created_at)}` : ''}
        </Text>
        {!compact && d.machine_name ? <Text style={font.tiny} numberOfLines={1}>{d.machine_name}</Text> : null}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: tone }}>{d.accepted ? `+${d.points}` : '0'}</Text>
        {d.status ? <Text style={{ fontSize: 12, color: tone, fontWeight: '600' }}>{STATUS_LABEL[d.status] ?? d.status}</Text> : null}
      </View>
    </Pressable>
  );
}
