export function authErrorText(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login')) return 'Email atau password salah.';
  if (m.includes('email not confirmed')) return 'Email belum diverifikasi. Cek kotak masuk email kamu.';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Email ini sudah terdaftar.';
  if (m.includes('password')) return 'Password minimal 8 karakter.';
  if (m.includes('network') || m.includes('fetch')) return 'Tidak ada koneksi ke server.';
  return msg;
}
