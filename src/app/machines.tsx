import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Banner, Card, Empty, Pill, Screen, TopBar, Button } from '@/components/ui';
import { fmtDistance, fmtInt, haversineKm } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Machine } from '@/lib/types';
import { colors, font, radius, space } from '@/theme';

/** Peta OpenStreetMap + Leaflet di WebView: tanpa API key. Hanya mesin yang terdaftar di database. */
function mapHtml(machines: Machine[], me: { lat: number; lng: number } | null) {
  const data = JSON.stringify(machines.map((m) => ({
    id: m.id, name: m.machine_name, code: m.machine_code, lat: m.latitude, lng: m.longitude,
    online: m.is_online, full: m.operational_status === 'full', fill: Math.round(Number(m.fill_percentage)),
  })));
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0}.pin{width:26px;height:26px;border-radius:13px;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}</style></head>
<body><div id="m"></div><script>
var ms=${data}, me=${JSON.stringify(me)};
var map=L.map('m',{zoomControl:true});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
var b=[];
ms.forEach(function(m){
  var c=!m.online?'#8A958F':(m.full?'#C8372D':'#11704A');
  var icon=L.divIcon({className:'',html:'<div class="pin" style="background:'+c+'"></div>',iconSize:[26,26],iconAnchor:[13,13]});
  L.marker([m.lat,m.lng],{icon:icon}).addTo(map).bindPopup('<b>'+m.name+'</b><br>'+m.code+'<br>'+(m.online?'Online':'Offline')+' · '+(m.full?'Penuh':'Tersedia')+' ('+m.fill+'%)')
   .on('click',function(){window.ReactNativeWebView.postMessage(m.id)});
  b.push([m.lat,m.lng]);
});
if(me){L.circleMarker([me.lat,me.lng],{radius:8,color:'#1D5FA8',fillOpacity:.8}).addTo(map).bindPopup('Lokasi kamu');b.push([me.lat,me.lng]);}
if(b.length>1)map.fitBounds(b,{padding:[40,40]});else if(b.length===1)map.setView(b[0],15);else map.setView([-7.2575,112.7521],11);
</script></body></html>`;
}

export default function Machines() {
  const [list, setList] = useState<Machine[] | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locDenied, setLocDenied] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    (async () => {
      const { data } = await supabase.from('machine_map').select('*').order('machine_name');
      setList((data as Machine[]) ?? []);
    })();
  }, []));

  const askLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return setLocDenied(true);
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  };

  const sorted = useMemo(() => {
    const l = (list ?? []).map((m) => ({ m, km: me && m.latitude != null && m.longitude != null ? haversineKm(me, { lat: m.latitude, lng: m.longitude }) : null }));
    return me ? l.sort((a, b) => (a.km ?? 1e9) - (b.km ?? 1e9)) : l;
  }, [list, me]);
  const html = useMemo(() => (list ? mapHtml(list, me) : ''), [list, me]);

  return (
    <Screen>
      <TopBar title="Lokasi mesin" />
      <View style={{ height: 320, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.border }}>
        {list ? <WebView originWhitelist={['*']} source={{ html }} onMessage={(e) => setSelected(e.nativeEvent.data)} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: space.sm }}>
        <Legend color={colors.primary} label="Online · tersedia" />
        <Legend color={colors.danger} label="Penuh" />
        <Legend color={colors.textFaint} label="Offline" />
      </View>
      {!me ? (
        locDenied ? <Banner tone="info" icon="location" text="Izin lokasi tidak diberikan. Jarak ke mesin tidak ditampilkan." /> :
          <Button title="Tampilkan jarak dari lokasiku" icon="navigate" variant="secondary" onPress={askLocation} style={{ marginTop: space.md }} />
      ) : null}
      <Text style={[font.h3, { marginTop: space.lg, marginBottom: space.sm }]}>Mesin terdaftar</Text>
      {list && list.length === 0 ? <Empty icon="location-outline" title="Belum ada mesin terdaftar" text="Lokasi mesin akan muncul setelah didaftarkan administrator." /> : null}
      {sorted.map(({ m, km }) => (
        <Card key={m.id} onPress={() => router.push({ pathname: '/machine/[id]', params: { id: m.id } })}
          style={{ marginBottom: space.sm, padding: space.md, borderWidth: selected === m.id ? 2 : 0, borderColor: colors.primary }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="hardware-chip" size={22} color={colors.primary} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{m.machine_name}</Text>
              <Text style={font.tiny}>{m.machine_code} · {m.location}</Text>
            </View>
            {km != null ? <Text style={{ fontWeight: '700', color: colors.textMuted }}>{fmtDistance(km)}</Text> : null}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
            <Pill label={m.is_online ? 'Online' : 'Offline'} tone={m.is_online ? 'green' : 'gray'} />
            <Pill label={m.operational_status === 'full' ? 'Penuh' : m.operational_status === 'maintenance' ? 'Perawatan' : 'Tersedia'} tone={m.operational_status === 'active' ? 'green' : m.operational_status === 'full' ? 'red' : 'yellow'} />
            <Pill label={`Terisi ${fmtInt(m.fill_percentage)}%`} tone="gray" />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginRight: 4 }} />
      <Text style={font.tiny}>{label}</Text>
    </View>
  );
}
