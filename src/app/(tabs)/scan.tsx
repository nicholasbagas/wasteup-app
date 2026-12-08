import { Redirect } from 'expo-router';
// Tab "Scan" hanya tombol; pemindai sebenarnya ada di /scanner (layar penuh).
export default function ScanTab() {
  return <Redirect href="/scanner" />;
}
