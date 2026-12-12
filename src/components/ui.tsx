import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, TextInput, View, type TextInputProps, type ViewStyle, type StyleProp, type ScrollViewInstance, RefreshControl } from 'react-native';
import { FONT, Text } from '@/components/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, font, radius, shadow, space } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true, scrollEnabled = true, refreshing, onRefresh, padded = true, bg = colors.bg, edges, scrollRef }: {
  children: React.ReactNode; scroll?: boolean;
  /** Ref ke ScrollView halaman, untuk melompat ke bagian tertentu (scrollTo). */
  scrollRef?: React.Ref<ScrollViewInstance>;
  /** false = halaman berhenti menggulir sementara (mis. saat jari menggeser peta di dalamnya). */
  scrollEnabled?: boolean; refreshing?: boolean; onRefresh?: () => void; padded?: boolean; bg?: string;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}) {
  const inner = padded ? { padding: space.lg, paddingBottom: space.xxl * 2 } : undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={edges ?? ['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          scrollEnabled={scrollEnabled}
          contentContainerStyle={inner}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[colors.primary]} /> : undefined}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function TopBar({ title, right, onBack }: { title: string; right?: React.ReactNode; onBack?: () => void }) {
  return (
    <View style={s.topbar}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        hitSlop={12}
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')))}
        style={s.backBtn}
      >
        <Ionicons name="arrow-back" size={22} color={colors.text} />
      </Pressable>
      <Text style={[font.h3, { flex: 1, textAlign: 'center' }]} numberOfLines={2} accessibilityRole="header">{title}</Text>
      <View style={{ minWidth: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, big }: {
  title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'gold';
  icon?: IconName; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; big?: boolean;
}) {
  const bg = { primary: colors.primaryDark, secondary: colors.mint, ghost: 'transparent', danger: colors.dangerBg, dark: colors.black, gold: colors.gold }[variant];
  const fg = { primary: colors.white, secondary: colors.secondary, ghost: colors.text, danger: colors.danger, dark: colors.white, gold: colors.onGold }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn, { backgroundColor: bg, paddingVertical: big ? 18 : 14 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.borderHi },
        (disabled || loading) && { opacity: 0.5 }, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }, style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={big ? 22 : 18} color={fg} style={{ marginRight: 8 }} /> : null}
          <Text style={{ color: fg, fontWeight: '700', fontSize: big ? 17 : 15 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string; error?: string | null }) {
  const { label, error, style, ...rest } = props;
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={[font.small, { marginBottom: 6, fontWeight: '600', color: colors.text }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={[s.input, error ? { borderColor: colors.danger } : null, style]}
        {...rest}
      />
      {error ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={15} color={colors.danger} style={{ marginRight: 5 }} />
          <Text style={{ color: colors.danger, fontSize: 13, flex: 1 }}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function Pill({ label, tone = 'green', icon }: { label: string; tone?: 'green' | 'red' | 'yellow' | 'gray' | 'blue' | 'purple'; icon?: IconName }) {
  const map = {
    green: [colors.mint, colors.secondary], red: [colors.dangerBg, colors.danger], yellow: [colors.warningBg, colors.warning],
    gray: [colors.cardHi, colors.textMuted], blue: [colors.infoBg, colors.info], purple: [colors.demoBg, colors.demo],
  }[tone];
  return (
    <View style={[s.pill, { backgroundColor: map[0] }]}>
      {icon ? <Ionicons name={icon} size={12} color={map[1]} style={{ marginRight: 4 }} /> : null}
      <Text style={{ color: map[1], fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.section}>
      <Text style={font.h3}>{title}</Text>
      {action ? <Pressable onPress={onAction} hitSlop={14} accessibilityRole="button"><View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ color: colors.secondary, fontWeight: '600', fontSize: 13 }}>{action}</Text><Ionicons name="arrow-forward" size={14} color={colors.secondary} style={{ marginLeft: 4 }} /></View></Pressable> : null}
    </View>
  );
}

export function Stat({ icon, label, value, style }: { icon: IconName; label: string; value: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={[{ flex: 1, padding: space.md }, style]}>
      <View style={s.statIcon}><Ionicons name={icon} size={18} color={colors.secondary} /></View>
      <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 8 }} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{value}</Text>
      <Text style={font.tiny} numberOfLines={3}>{label}</Text>
    </Card>
  );
}

export function Empty({ icon, title, text, action, onAction }: { icon: IconName; title: string; text?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ alignItems: 'center', padding: space.xl }}>
      <View style={[s.statIcon, { width: 64, height: 64, borderRadius: 32 }]}><Ionicons name={icon} size={30} color={colors.secondary} /></View>
      <Text style={[font.h3, { marginTop: space.md, textAlign: 'center' }]}>{title}</Text>
      {text ? <Text style={[font.small, { textAlign: 'center', marginTop: 6 }]}>{text}</Text> : null}
      {action && onAction ? <Button title={action} onPress={onAction} variant="secondary" style={{ marginTop: space.lg }} /> : null}
    </View>
  );
}

export function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={[font.small, { flex: 1 }]}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={[font.body, { fontWeight: '600', flexShrink: 1, textAlign: 'right' }, mono && { fontFamily: 'monospace', fontSize: 13 }]} selectable>{value}</Text>
      ) : value}
    </View>
  );
}

export function Banner({ tone, icon, text }: { tone: 'info' | 'warning' | 'danger' | 'demo' | 'success'; icon: IconName; text: string }) {
  const c = {
    info: [colors.infoBg, colors.info], warning: [colors.warningBg, colors.warning], danger: [colors.dangerBg, colors.danger],
    demo: [colors.demoBg, colors.demo], success: [colors.mint, colors.secondary],
  }[tone];
  return (
    <View style={[s.banner, { backgroundColor: c[0] }]}>
      <Ionicons name={icon} size={18} color={c[1]} style={{ marginRight: 8, marginTop: 1 }} />
      <Text style={{ color: c[1], flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 18 }}>{text}</Text>
    </View>
  );
}

/** Kerangka pemuatan: bentuk abu-abu berdenyut pelan di posisi konten yang akan muncul. */
export function Skeleton({ width = '100%', height = 16, radius: r = 8, style }: { width?: number | `${number}%`; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const a = React.useRef(new Animated.Value(0.55)).current;
  React.useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 650, useNativeDriver: true }),
      Animated.timing(a, { toValue: 0.55, duration: 650, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  return <Animated.View accessibilityLabel="Memuat" style={[{ width, height, borderRadius: r, backgroundColor: colors.cardHi, opacity: a }, style]} />;
}

/** Kerangka daftar transaksi (dipakai di Home, Riwayat, Saldo). */
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  return (
    <View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 }}>
          <Skeleton width={40} height={40} radius={20} />
          <View style={{ flex: 1, gap: 6 }}><Skeleton width="70%" height={14} /><Skeleton width="45%" height={11} /></View>
          <Skeleton width={44} height={16} />
        </View>
      ))}
    </View>
  );
}

export function Loading() {
  return <View style={{ padding: space.xxl, alignItems: 'center' }}><ActivityIndicator color={colors.primary} size="large" /></View>;
}

const s = StyleSheet.create({
  topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.md, backgroundColor: colors.bg },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.border },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 48 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderHi, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text, minHeight: 48, fontFamily: FONT.regular },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xl, marginBottom: space.md },
  statIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 12 },
  banner: { flexDirection: 'row', borderRadius: radius.md, padding: space.md, marginBottom: space.md },
});
