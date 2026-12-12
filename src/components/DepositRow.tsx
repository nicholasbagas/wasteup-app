import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/AppText';
import { BottleBadge, StatusBadge } from '@/components/Brand';
import { bottleLabel, fmtDateTime, fmtWeight, STATUS_LABEL } from '@/lib/format';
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

export function DepositRow({ d, onPress, compact, showId }: { d: DepositLike; onPress?: () => void; compact?: boolean; showId?: boolean }) {
  const pending = d.status === 'pending' || d.status === 'awaiting_sync';
  const tone = !d.accepted ? colors.danger : pending ? colors.warning : colors.secondary;
  const label = !d.accepted ? 'Ditolak' : d.status ? STATUS_LABEL[d.status] ?? d.status : 'Berhasil';
  const badgeTone = !d.accepted ? 'red' : pending ? 'gold' : 'green';
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 }, pressed && { opacity: 0.7 }]}>
      <BottleBadge size={46} tone={!d.accepted ? 'red' : pending ? 'yellow' : 'green'} />
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { fontWeight: '700' }]} numberOfLines={1}>{d.title ?? (d.accepted ? 'Setoran Botol Plastik' : 'Botol ditolak')}</Text>
        <Text style={font.tiny} numberOfLines={1}>
          {d.accepted
            ? `${bottleLabel(d)} · ${fmtWeight(d.weight_g)}${d.barcode_read === false ? ' · tak dikenali kamera' : ''}`
            : d.rejection_reason ?? 'Tidak memenuhi syarat'}
        </Text>
        {showId ? <Text style={[font.tiny, { color: colors.textFaint }]} numberOfLines={1}>#WU{d.id.replace(/-/g, '').slice(0, 8).toUpperCase()}</Text> : null}
        {!compact ? <Text style={[font.tiny, { color: colors.textFaint }]} numberOfLines={1}>{fmtDateTime(d.created_at)}{d.machine_name ? ` · ${d.machine_name}` : ''}</Text> : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: tone }}>{d.accepted ? `+${d.points} Poin` : '0 Poin'}</Text>
        <StatusBadge label={label} tone={badgeTone} />
      </View>
    </Pressable>
  );
}
