import React from 'react';
import { Switch, View } from 'react-native';
import { Text } from '@/components/AppText';
import { Banner, Card, Screen, TopBar } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/store/auth';
import { usePrefs } from '@/store/prefs';
import { colors, font, space } from '@/theme';

function Toggle({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ flex: 1, marginRight: space.md }}>
        <Text style={[font.body, { fontWeight: '700' }]}>{label}</Text>
        <Text style={font.small}>{desc}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.secondary }} thumbColor={value ? colors.primary : '#f4f3f4'} />
    </View>
  );
}

export default function Settings() {
  const prefs = usePrefs();
  const { profile, refreshProfile } = useAuth();
  return (
    <Screen>
      <TopBar title="Pengaturan" />
      <Banner tone="info" icon="information-circle" text="Notifikasi saat ini tampil di dalam aplikasi (animasi poin & halaman Notifikasi). Push notification ke HP belum diaktifkan di versi ini." />
      <Card style={{ paddingVertical: 0 }}>
        <Toggle label="Animasi poin masuk" desc="Tampilkan +N POIN saat botol diterima" value={prefs.notifyDeposits} onChange={(v) => prefs.set({ notifyDeposits: v })} />
        <Toggle label="Info kampanye" desc="Tampilkan kampanye pengali poin yang aktif" value={prefs.notifyCampaigns} onChange={(v) => prefs.set({ notifyCampaigns: v })} />
        <Toggle label="Izinkan notifikasi akun" desc="Disimpan di profil server untuk push notification nanti" value={profile?.notify_push ?? true}
          onChange={async (v) => { if (profile) { await supabase.from('profiles').update({ notify_push: v }).eq('id', profile.id); refreshProfile(); } }} />
      </Card>
      <Text style={[font.h3, { marginTop: space.lg, marginBottom: space.sm }]}>Privasi</Text>
      <Card style={{ paddingVertical: 0 }}>
        <Toggle label="Tampil di papan peringkat" desc="Nama singkat (mis. Alya P.) dan jumlah botol terlihat pengguna lain. Matikan untuk bersembunyi."
          value={profile?.show_on_leaderboard ?? true}
          onChange={async (v) => { if (profile) { await supabase.from('profiles').update({ show_on_leaderboard: v }).eq('id', profile.id); refreshProfile(); } }} />
      </Card>
    </Screen>
  );
}
