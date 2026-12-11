import React, { useMemo } from 'react';
import { WebView } from 'react-native-webview';
import type { Machine } from '@/lib/types';

/** Peta OpenStreetMap + Leaflet di WebView: tanpa API key. Hanya mesin yang terdaftar di database. */
function mapHtml(machines: Machine[], me: { lat: number; lng: number } | null) {
  const data = JSON.stringify(machines.map((m) => ({
    id: m.id, name: m.machine_name, code: m.machine_code, lat: m.latitude, lng: m.longitude,
    online: m.is_online, full: m.operational_status === 'full', fill: Math.round(Number(m.fill_percentage)),
  })));
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0;overflow:hidden;overscroll-behavior:none;touch-action:none}.pin{width:26px;height:26px;border-radius:13px;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}</style></head>
<body><div id="m"></div><script>
var ms=${data}, me=${JSON.stringify(me)};
var map=L.map('m',{zoomControl:true});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'origin',attribution:'© OpenStreetMap contributors'}).addTo(map);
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

export function MachineMap({ machines, me, onSelect }: { machines: Machine[]; me: { lat: number; lng: number } | null; onSelect: (id: string) => void }) {
  const html = useMemo(() => mapHtml(machines, me), [machines, me]);
  // nestedScrollEnabled (Android) + tanpa gulir/pantulan WebView sendiri: geseran jari dipakai Leaflet untuk menggeser peta.
  return (
    <WebView originWhitelist={['*']} source={{ html, baseUrl: 'https://github.com/nicholasbagas/wasteup-app' }} onMessage={(e) => onSelect(e.nativeEvent.data)}
      nestedScrollEnabled scrollEnabled={false} bounces={false} overScrollMode="never" />
  );
}
