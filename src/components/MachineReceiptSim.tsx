import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { QrSvg } from '@/components/QrSvg';
import { Button } from '@/components/ui';
import { evaluateDeposit } from '@shared/points';
import { encodeReceiptItems, type ReceiptItem } from '@shared/qrformat';
import { fmtInt } from '@/lib/format';
import { colors, font, radius, space } from '@/theme';

/**
 * KHUSUS PRATINJAU UI: meniru layar LCD mesin setelah pengguna menekan Selesai.
 * Mesin menampilkan daftar botol yang diterima + QR struk dengan ID acak.
 * Tanda tangan di sini nol (pratinjau tidak punya secret mesin); server asli menolaknya.
 */
const POOL: ReceiptItem[] = [
  { volume_ml: 600, weight_g: 16.4, material: 'PET', barcode_read: true },
  { volume_ml: 330, weight_g: 14, material: 'PET', barcode_read: true },
  { volume_ml: 600, weight_g: 15.2, material: 'PET', barcode_read: false },
  { volume_ml: 1500, weight_g: 35, material: 'PET', barcode_read: true },
  { volume_ml: 1000, weight_g: 38, material: 'HDPE', barcode_read: true },
];
const ID_CHARS = '0123456789abcdefghijklmnopqrstuvwxyz';
const MACHINE = 'WST-SBY-0001';

function makeReceipt() {
  const n = 1 + Math.floor(Math.random() * 4);
  const items = Array.from({ length: n }, () => POOL[Math.floor(Math.random() * POOL.length)]);
  const rid = Array.from({ length: 10 }, () => ID_CHARS[Math.floor(Math.random() * 36)]).join('');
  return { rid, items, raw: `WU1.R.${MACHINE}.${rid}.${encodeReceiptItems(items)}.${'0'.repeat(32)}` };
}

const estimate = (b: ReceiptItem) => evaluateDeposit({
  weight_g: b.weight_g, volume_ml: b.volume_ml, barcode_read: b.barcode_read, material: b.material,
  metal_detected: false, device_accepted: true, device_rejection_code: null, product: null, campaign_multiplier: 1,
}).points;

export function MachineReceiptSim({ onScan, onClose }: { onScan: (raw: string) => void; onClose: () => void }) {
  const [rc, setRc] = useState(makeReceipt);
  const est = useMemo(() => rc.items.map(estimate), [rc]);
  const total = est.reduce((a, b) => a + b, 0);
  return (
    <View style={st.backdrop}>
      <View style={st.sheet}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="tv-outline" size={20} color={colors.gold} />
          <Text style={[font.h3, { marginLeft: 8, flex: 1 }]}>Layar mesin (simulasi)</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Tutup">
            <Ionicons name="close" size={24} color={colors.textMuted} />
          </Pressable>
        </View>
        <ScrollView style={{ marginTop: space.md }} contentContainerStyle={{ paddingBottom: space.sm }}>
          <View style={st.lcd}>
            <Text style={st.lcdTitle}>SETORAN SELESAI · {MACHINE}</Text>
            {rc.items.map((b, i) => (
              <View key={i} style={st.row}>
                <Text style={st.lcdText}>{i + 1}. {b.material} {fmtInt(b.volume_ml)} ml · {String(b.weight_g).replace('.', ',')} g{b.barcode_read ? '' : ' · tanpa barcode'}</Text>
                <Text style={st.lcdPts}>±{est[i]}</Text>
              </View>
            ))}
            <View style={[st.row, { borderTopWidth: 1, borderTopColor: 'rgba(17,112,74,0.25)', marginTop: 4, paddingTop: 6 }]}>
              <Text style={[st.lcdText, { fontWeight: '700' }]}>{rc.items.length} botol diterima</Text>
              <Text style={[st.lcdPts, { fontSize: 15 }]}>±{fmtInt(total)} poin</Text>
            </View>
            <View style={{ alignItems: 'center', marginTop: space.md }}>
              <QrSvg value={rc.raw} size={190} />
              <Text style={[st.lcdText, { marginTop: 6, textAlign: 'center' }]}>Scan dengan aplikasi WasteUp · ID struk {rc.rid}</Text>
            </View>
          </View>
          <Text style={[font.tiny, { marginTop: space.sm, textAlign: 'center' }]}>
            Angka ± hanya perkiraan dari mesin. Poin final dihitung dan dikonfirmasi server WasteUp setelah QR dipindai. Setiap struk punya ID acak dan hanya bisa diklaim sekali.
          </Text>
        </ScrollView>
        <Button title="Scan QR ini" icon="scan" onPress={() => onScan(rc.raw)} big />
        <Button title="Setor botol lain (QR baru)" icon="shuffle" variant="secondary" onPress={() => setRc(makeReceipt())} style={{ marginTop: space.sm }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, maxHeight: '92%' },
  lcd: { backgroundColor: '#EAF6EF', borderRadius: radius.md, padding: space.md, borderWidth: 6, borderColor: '#1b1e1d' },
  lcdTitle: { color: '#11704A', fontWeight: '800', fontSize: 12, letterSpacing: 0.5, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  lcdText: { color: '#16201B', fontSize: 13, flexShrink: 1 },
  lcdPts: { color: '#11704A', fontWeight: '800', fontSize: 13, marginLeft: 8 },
});
