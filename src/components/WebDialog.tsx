/**
 * Di web, Alert.alert dari React Native tidak menampilkan apa pun (dan window.confirm sering diblokir).
 * Komponen ini mengganti Alert.alert di web dengan dialog di dalam aplikasi. Di Android tidak dipakai.
 */
import React from 'react';
import { Alert, Platform, Pressable, View, type AlertButton } from 'react-native';
import { Text } from '@/components/AppText';
import { create } from 'zustand';
import { colors, font, radius, space } from '@/theme';

interface DialogState {
  dlg: { title: string; message?: string; buttons: AlertButton[] } | null;
  show: (title: string, message?: string, buttons?: AlertButton[]) => void;
  close: () => void;
}
const useDialog = create<DialogState>((set) => ({
  dlg: null,
  show: (title, message, buttons) => set({ dlg: { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] } }),
  close: () => set({ dlg: null }),
}));

export function installWebAlert() {
  if (Platform.OS !== 'web') return;
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => useDialog.getState().show(title, message, buttons);
}

export function WebDialogHost() {
  const { dlg, close } = useDialog();
  if (Platform.OS !== 'web' || !dlg) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: space.xl, zIndex: 1000 }}>
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.xl, padding: space.xl, width: '100%', maxWidth: 360 }} accessibilityRole="alert">
        <Text style={font.h3}>{dlg.title}</Text>
        {dlg.message ? <Text style={[font.small, { marginTop: space.sm }]}>{dlg.message}</Text> : null}
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm, marginTop: space.lg, flexWrap: 'wrap' }}>
          {dlg.buttons.map((b, i) => (
            <Pressable key={i} onPress={() => { close(); b.onPress?.(); }} accessibilityRole="button"
              style={({ pressed }) => [{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.md, minHeight: 44, justifyContent: 'center', backgroundColor: b.style === 'cancel' ? colors.bg : b.style === 'destructive' ? colors.dangerBg : colors.mint }, pressed && { opacity: 0.7 }]}>
              <Text style={{ fontWeight: '800', color: b.style === 'destructive' ? colors.danger : b.style === 'cancel' ? colors.textMuted : colors.primary }}>{b.text ?? 'OK'}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
