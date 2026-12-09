import { Platform } from 'react-native';

/**
 * Tema gelap WasteUp (hijau tua + emas), mengikuti mockup Des 2026.
 * Nama token tetap sama dengan tema terang sebelumnya supaya semua layar ikut berubah:
 * - bg/card/surface: lapisan latar (paling gelap → paling terang)
 * - primary: hijau terang untuk aksi & status berhasil
 * - gold: poin, reward, dan tombol utama non-scan
 */
export const colors = {
  primary: '#2FB866',
  primaryDark: '#1E8E4E',
  secondary: '#5FD394',
  /** Latar hijau samar untuk chip/ikon (dulu mint terang). */
  mint: '#123D27',
  white: '#FFFFFF',
  bg: '#061A10',
  bgDeep: '#04120B',
  card: '#0D2619',
  cardHi: '#123222',
  /** Permukaan terangkat: input, sheet, dialog (dulu putih). */
  surface: '#143524',
  border: '#1F4631',
  borderHi: '#2B5E42',
  text: '#F1F7F3',
  textMuted: '#A8BEB1',
  textFaint: '#7D978A',
  danger: '#FF7A6B',
  dangerBg: '#3A1714',
  warning: '#F2B544',
  warningBg: '#33280F',
  info: '#7DB4F5',
  infoBg: '#12263A',
  demo: '#C9A3F5',
  demoBg: '#2A1A3D',
  black: '#020A06',
  /** Emas brand (koin di logo): poin, reward, tombol utama. */
  gold: '#E8B43A',
  goldLight: '#F5CC5C',
  goldDark: '#C9962A',
  goldBg: '#2E2610',
  /** Teks di atas tombol emas. */
  onGold: '#1E1604',
};

/** Gradien yang dipakai berulang (atas-kiri → bawah-kanan). */
export const gradients = {
  screen: ['#0A2617', '#061A10', '#04120B'],
  card: ['#16422B', '#0E2C1D'],
  cta: ['#3CC877', '#1E8E4E'],
  gold: ['#F5CC5C', '#D9A030'],
  hero: ['#1C5A38', '#0F3523'],
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const shadow = Platform.select({
  android: { elevation: 0 },
  default: { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
}) as object;

export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: colors.text },
  h2: { fontSize: 22, fontWeight: '800' as const, color: colors.text },
  h3: { fontSize: 17, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  small: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  tiny: { fontSize: 12, color: colors.textMuted },
};
