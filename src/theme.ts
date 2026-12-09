import { Platform } from 'react-native';

export const colors = {
  primary: '#11704A',
  primaryDark: '#0B5236',
  secondary: '#3DBA80',
  mint: '#E8F6EF',
  white: '#FFFFFF',
  bg: '#F4F6F5',
  card: '#FFFFFF',
  border: '#E3E8E5',
  text: '#1F2A24',
  textMuted: '#5F6B65',
  textFaint: '#6F7A74',
  danger: '#C8372D',
  dangerBg: '#FDECEA',
  warning: '#B7791F',
  warningBg: '#FFF6E0',
  info: '#1D5FA8',
  infoBg: '#E7F0FB',
  demo: '#7A3FB5',
  demoBg: '#F3ECFB',
  black: '#101412',
  /** Emas brand (koin di logo): khusus poin & reward, dipakai secukupnya. */
  gold: '#D4A437',
  goldDark: '#8A6410',
  goldBg: '#FBF3E0',
};

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const shadow = Platform.select({
  android: { elevation: 1 },
  default: { shadowColor: '#0B3B27', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
}) as object;

export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: colors.text },
  h2: { fontSize: 22, fontWeight: '800' as const, color: colors.text },
  h3: { fontSize: 17, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  small: { fontSize: 14, color: colors.textMuted, lineHeight: 20 },
  tiny: { fontSize: 12, color: colors.textMuted },
};
