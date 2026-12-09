import { Redirect } from 'expo-router';
import React from 'react';

/** Alamat tak dikenal (mis. saat versi web dibuka dari sub-path): kembali ke layar pembuka. */
export default function NotFound() {
  return <Redirect href="/" />;
}
