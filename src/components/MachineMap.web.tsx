/**
 * Versi web dari peta mesin. Ubin OpenStreetMap tidak bisa dimuat di halaman pratinjau web,
 * jadi di sini mesin digambar di peta skematis (posisi relatif dari lintang/bujur) tanpa jalan.
 * Di Android tetap memakai peta Leaflet + OpenStreetMap (MachineMap.tsx).
 */
import React, { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/components/AppText';
import type { Machine } from '@/lib/types';
import { colors } from '@/theme';

export function MachineMap({ machines, me, onSelect }: { machines: Machine[]; me: { lat: number; lng: number } | null; onSelect: (id: string) => void }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [sel, setSel] = useState<string | null>(null);
  const pts = machines.filter((m) => m.latitude != null && m.longitude != null);
  const all = [...pts.map((m) => ({ lat: m.latitude!, lng: m.longitude! })), ...(me ? [me] : [])];
  const lat0 = Math.min(...all.map((p) => p.lat)), lat1 = Math.max(...all.map((p) => p.lat));
  const lng0 = Math.min(...all.map((p) => p.lng)), lng1 = Math.max(...all.map((p) => p.lng));
  const pad = 36;
  const xy = (p: { lat: number; lng: number }) => ({
    x: pad + ((p.lng - lng0) / (lng1 - lng0 || 1)) * (size.w - 2 * pad),
    y: pad + ((lat1 - p.lat) / (lat1 - lat0 || 1)) * (size.h - 2 * pad),
  });
  const grid = Array.from({ length: 7 }, (_, i) => i);
  return (
    <View style={{ flex: 1, backgroundColor: '#0E2A1C' }} onLayout={(e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {grid.map((i) => <View key={'v' + i} style={{ position: 'absolute', top: 0, bottom: 0, left: `${(i + 1) * 12.5}%`, width: 1, backgroundColor: '#17402A' }} />)}
      {grid.map((i) => <View key={'h' + i} style={{ position: 'absolute', left: 0, right: 0, top: `${(i + 1) * 12.5}%`, height: 1, backgroundColor: '#17402A' }} />)}
      {/* Sungai skematis untuk memberi rasa peta kota */}
      <View style={{ position: 'absolute', left: '-10%', right: '-10%', top: '46%', height: 14, backgroundColor: '#1E4A66', transform: [{ rotate: '-8deg' }] }} />
      {size.w > 0 && pts.map((m) => {
        const { x, y } = xy({ lat: m.latitude!, lng: m.longitude! });
        const c = !m.is_online ? colors.textFaint : m.operational_status === 'full' ? colors.danger : colors.primary;
        return (
          <Pressable key={m.id} accessibilityLabel={m.machine_name} onPress={() => { setSel(m.id); onSelect(m.id); }}
            style={{ position: 'absolute', left: x - 14, top: y - 14, width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: 3, borderColor: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,.35)' } as any} />
        );
      })}
      {size.w > 0 && me ? (() => { const { x, y } = xy(me); return <View style={{ position: 'absolute', left: x - 8, top: y - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: '#1D5FA8' }} />; })() : null}
      {sel ? (() => {
        const m = machines.find((x) => x.id === sel)!;
        return (
          <View style={{ position: 'absolute', left: 10, right: 10, bottom: 10, backgroundColor: colors.surface, borderRadius: 12, padding: 10 }}>
            <Text style={{ fontWeight: '800' }}>{m.machine_name}</Text>
            <Text style={{ fontSize: 12, color: colors.textMuted }}>{m.machine_code} · {m.is_online ? 'Online' : 'Offline'} · {m.operational_status === 'full' ? 'Penuh' : 'Tersedia'} ({Math.round(Number(m.fill_percentage))}%)</Text>
          </View>
        );
      })() : null}
      <Text style={{ position: 'absolute', top: 8, right: 10, fontSize: 11, color: colors.textMuted, fontWeight: '700' }}>Peta skematis (web)</Text>
    </View>
  );
}
