import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Text } from '@/components/AppText';
import { machineStatus } from '@/lib/machineStatus';
import type { Machine } from '@/lib/types';
import { colors, radius, space } from '@/theme';

/**
 * Peta OpenStreetMap + Leaflet di WebView: tanpa API key. Hanya mesin yang terdaftar di database.
 * Warna pin & teks pop-up diambil dari machineStatus() — sumber yang sama dengan daftar mesin.
 * Bila Leaflet/ubin peta gagal dimuat (mis. mode pesawat), halaman memberi tahu aplikasi lewat postMessage
 * dan aplikasi menampilkan pesan + tombol Coba lagi; daftar mesin di bawah peta tetap bisa dipakai.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function mapHtml(machines: Machine[], me: { lat: number; lng: number } | null) {
  const data = JSON.stringify(machines.filter((m) => m.latitude != null && m.longitude != null).map((m) => {
    const st = machineStatus(m);
    return { id: m.id, name: esc(m.machine_name), code: esc(m.machine_code), lat: m.latitude, lng: m.longitude, color: st.color, label: st.label, fill: Math.round(Number(m.fill_percentage)) };
  }));
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script>function wuPost(o){try{window.ReactNativeWebView.postMessage(JSON.stringify(o))}catch(e){}}</script>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" onerror="wuPost({t:'offline'})"></script>
<style>html,body,#m{height:100%;margin:0;overflow:hidden;overscroll-behavior:none;touch-action:none;background:#0E2A1C}.pin{width:26px;height:26px;border-radius:13px;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}</style></head>
<body><div id="m"></div><script>
if(typeof L==='undefined'){wuPost({t:'offline'});}else{
var ms=${data}, me=${JSON.stringify(me)};
var map=L.map('m',{zoomControl:true});
var tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'origin',attribution:'© OpenStreetMap contributors'}).addTo(map);
var told=false;tiles.on('tileerror',function(){if(!told){told=true;wuPost({t:'tiles'});}});
var b=[];
ms.forEach(function(m){
  var icon=L.divIcon({className:'',html:'<div class="pin" style="background:'+m.color+'"></div>',iconSize:[26,26],iconAnchor:[13,13]});
  L.marker([m.lat,m.lng],{icon:icon}).addTo(map).bindPopup('<b>'+m.name+'</b><br>'+m.code+'<br>'+m.label+' · terisi '+m.fill+'%')
   .on('click',function(){wuPost({t:'select',id:m.id})});
  b.push([m.lat,m.lng]);
});
if(me){L.circleMarker([me.lat,me.lng],{radius:8,color:'#1D5FA8',fillOpacity:.8}).addTo(map).bindPopup('Lokasi kamu');b.push([me.lat,me.lng]);}
if(b.length>1)map.fitBounds(b,{padding:[40,40]});else if(b.length===1)map.setView(b[0],15);else map.setView([-7.2575,112.7521],11);
}
</script></body></html>`;
}

export function MachineMap({ machines, me, onSelect }: { machines: Machine[]; me: { lat: number; lng: number } | null; onSelect: (id: string) => void }) {
  const html = useMemo(() => mapHtml(machines, me), [machines, me]);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<null | 'offline' | 'tiles'>(null);

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { t?: string; id?: string } = {};
    try { msg = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (msg.t === 'select' && msg.id) onSelect(msg.id);
    else if (msg.t === 'offline') setProblem('offline');
    else if (msg.t === 'tiles') setProblem((p) => p ?? 'tiles');
  };
  const retry = () => { setProblem(null); setAttempt((a) => a + 1); };

  return (
    <View style={{ flex: 1 }}>
      {/* nestedScrollEnabled (Android) + tanpa gulir/pantulan WebView sendiri: geseran jari dipakai Leaflet untuk menggeser peta. */}
      <WebView key={attempt} originWhitelist={['*']} source={{ html, baseUrl: 'https://github.com/nicholasbagas/wasteup-app' }} onMessage={onMessage}
        onError={() => setProblem('offline')} nestedScrollEnabled scrollEnabled={false} bounces={false} overScrollMode="never"
        style={{ backgroundColor: '#0E2A1C' }} />
      {problem ? (
        <View pointerEvents="box-none" style={[{ position: 'absolute', left: 10, right: 10 }, problem === 'offline' ? { top: 0, bottom: 0, justifyContent: 'center' } : { bottom: 10 }]}>
          <View accessibilityRole="alert" style={{ backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderHi, padding: space.md, flexDirection: 'row', alignItems: 'center' }}>
            <Ionicons name="cloud-offline-outline" size={22} color={colors.warning} />
            <Text style={{ flex: 1, marginHorizontal: space.sm, color: colors.text, fontSize: 13 }}>
              {problem === 'offline' ? 'Peta tidak dapat dimuat — periksa koneksi. Daftar mesin di bawah tetap bisa dipakai.' : 'Sebagian peta tidak dapat dimuat — periksa koneksi.'}
            </Text>
            <Pressable onPress={retry} accessibilityRole="button" hitSlop={8} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8 }}>
              <Text style={{ color: colors.secondary, fontWeight: '700' }}>Coba lagi</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
