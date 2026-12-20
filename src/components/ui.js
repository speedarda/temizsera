import React from 'react';
import { View, Text, Pressable, ScrollView, TextInput, ActivityIndicator, StyleSheet } from 'react-native';
import { ChevronLeft, Search, MessageCircle } from 'lucide-react-native';
import { C, F, R, T, TOUCH, TABBAR_SPACE } from '../theme';

export function Txt({ style, ...p }) {
  return <Text style={[{ color: C.text, fontFamily: F.medium, fontSize: 15 }, style]} {...p} />;
}

export function Screen({ children, scroll = true, contentStyle, scrollRef }) {
  if (!scroll) return <View style={[s.screen, contentStyle]}>{children}</View>;
  return (
    <ScrollView
      ref={scrollRef}
      style={s.screenWrap}
      contentContainerStyle={[s.screen, { paddingBottom: TABBAR_SPACE }, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function Header({ title, subtitle, onBack, right }) {
  return (
    <View style={s.header}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Geri"
          hitSlop={6}
          style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.7 }]}
        >
          <ChevronLeft color={C.text} size={22} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        {subtitle ? <Txt style={[T.label, { color: C.muted, marginBottom: 2 }]}>{subtitle}</Txt> : null}
        <Txt style={T.title} numberOfLines={2}>
          {title}
        </Txt>
      </View>
      {right}
    </View>
  );
}

/** Başlığın sağındaki Asistan düğmesi (yapay zekâ sohbeti). */
export function AssistantButton({ onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Asistan"
      style={({ pressed }) => [s.assist, pressed && { opacity: 0.8 }]}
    >
      <MessageCircle color={C.text} size={18} />
      <Txt style={[T.label, { color: C.text }]}>Asistan</Txt>
    </Pressable>
  );
}

export function Card({ children, style, color = C.card, onPress, accessibilityLabel }) {
  const body = <View style={[s.card, { backgroundColor: color }, style]}>{children}</View>;
  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}
    >
      {body}
    </Pressable>
  );
}

/** Hap düğme (filtre / seçim). Seçili: vurgu sarı. */
export function Pill({ label, selected, onPress, icon, tone = 'dark', style, small }) {
  const light = tone === 'light'; // pastel kart üstünde: seçili hap koyu zemin + vurgu yazı
  const bg = selected ? (light ? C.ink : C.accent) : light ? 'rgba(26,28,25,0.08)' : C.row;
  const fg = selected ? (light ? C.accent : C.ink) : light ? C.ink : C.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        s.pill,
        small && { paddingHorizontal: 14 },
        { backgroundColor: bg },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {icon ? icon(fg) : null}
      <Txt style={[T.label, { color: fg }]}>{label}</Txt>
    </Pressable>
  );
}

export function PillRow({ children, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[{ gap: 8, paddingRight: 20 }, style]}
      style={{ marginHorizontal: -20, paddingLeft: 20, flexGrow: 0 }}
    >
      {children}
    </ScrollView>
  );
}

/** Statik rozet (dokunulmaz) */
export function Badge({ label, color, textColor = C.ink, icon, style }) {
  return (
    <View style={[s.badge, { backgroundColor: color }, style]}>
      {icon ? icon(textColor) : null}
      <Txt style={[T.small, { color: textColor }]}>{label}</Txt>
    </View>
  );
}

export function Button({ label, onPress, variant = 'primary', disabled, icon, loading, style }) {
  const primary = variant === 'primary';
  const bg = primary ? C.accent : 'transparent';
  const fg = primary ? C.ink : C.text;
  return (
    <Pressable
      onPress={disabled || loading ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg },
        !primary && { borderWidth: 1.5, borderColor: C.line },
        disabled && { opacity: 0.4 },
        pressed && !disabled && { opacity: 0.85 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? icon(fg) : null}
      <Txt style={{ fontFamily: F.bold, fontSize: 16, color: fg }}>{label}</Txt>
    </Pressable>
  );
}

export function StatCard({ value, label, color }) {
  return (
    <View style={[s.stat, { backgroundColor: color }]}>
      <Txt style={[T.big, { color: C.ink, fontSize: 32 }]}>{value}</Txt>
      <Txt style={[T.label, { color: C.ink, opacity: 0.75 }]} numberOfLines={2}>
        {label}
      </Txt>
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }) {
  return (
    <View style={s.search}>
      <Search color={C.muted} size={20} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        style={s.searchInput}
        returnKeyType="search"
        autoCorrect={false}
      />
    </View>
  );
}

export function Field({ label, optional, style, ...p }) {
  return (
    <View style={{ gap: 8 }}>
      {label ? (
        <Txt style={[T.label, { color: C.muted }]}>
          {label}
          {optional ? <Txt style={[T.label, { color: C.muted, opacity: 0.7 }]}> · isteğe bağlı</Txt> : null}
        </Txt>
      ) : null}
      <TextInput placeholderTextColor={C.muted} style={[s.input, style]} {...p} />
    </View>
  );
}

export function SectionTitle({ children, right }) {
  return (
    <View style={s.section}>
      <Txt style={T.h2}>{children}</Txt>
      {right}
    </View>
  );
}

export function Empty({ title, text }) {
  return (
    <View style={s.empty}>
      <Txt style={[T.h2, { textAlign: 'center' }]}>{title}</Txt>
      {text ? <Txt style={[T.body, { color: C.muted, textAlign: 'center' }]}>{text}</Txt> : null}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ paddingVertical: 48, alignItems: 'center' }}>
      <ActivityIndicator color={C.accent} />
    </View>
  );
}

export function ErrorBox({ error, onRetry }) {
  return (
    <Card style={{ gap: 12 }}>
      <Txt style={T.h2}>Veri alınamadı</Txt>
      <Txt style={{ color: C.muted }}>{String(error?.message || error)}</Txt>
      {onRetry ? <Button label="Tekrar dene" variant="secondary" onPress={onRetry} /> : null}
    </Card>
  );
}

export function Avatar({ text, color = C.sage, size = 48 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt style={{ fontFamily: F.xbold, fontSize: size * 0.36, color: C.ink }}>{text}</Txt>
    </View>
  );
}

export const s = StyleSheet.create({
  screenWrap: { flex: 1 },
  screen: { paddingHorizontal: 20, paddingTop: 8, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: TOUCH, marginBottom: 4 },
  backBtn: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: R.pill,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderRadius: R.card, padding: 18 },
  assist: {
    minHeight: TOUCH,
    paddingHorizontal: 14,
    borderRadius: R.pill,
    backgroundColor: C.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pill: {
    minHeight: TOUCH,
    paddingHorizontal: 18,
    borderRadius: R.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: R.pill,
    alignSelf: 'flex-start',
  },
  btn: {
    minHeight: 56,
    borderRadius: R.pill,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stat: { flex: 1, borderRadius: R.card, padding: 14, paddingTop: 16, gap: 2, minHeight: 104, justifyContent: 'space-between' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: C.card,
    borderRadius: R.pill,
    paddingHorizontal: 18,
    minHeight: 52,
  },
  searchInput: { flex: 1, color: C.text, fontFamily: F.medium, fontSize: 15, paddingVertical: 12, outlineStyle: 'none' },
  input: {
    backgroundColor: C.row,
    borderRadius: R.inner,
    minHeight: 52,
    paddingHorizontal: 16,
    color: C.text,
    fontFamily: F.medium,
    fontSize: 16,
    outlineStyle: 'none',
  },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  empty: { paddingVertical: 40, paddingHorizontal: 24, gap: 6, alignItems: 'center' },
});
