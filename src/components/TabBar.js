import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Users, FlaskConical, Plus, ClipboardList, ChartColumn } from 'lucide-react-native';
import { C, F, R } from '../theme';
import { Txt } from './ui';

const TABS = [
  { key: 'farmers', label: 'Çiftçiler', Icon: Users },
  { key: 'pesticides', label: 'İlaçlar', Icon: FlaskConical },
  { key: 'new', label: 'Yeni çiftçi', center: true },
  { key: 'tests', label: 'Testler', Icon: ClipboardList },
  { key: 'reports', label: 'Raporlar', Icon: ChartColumn },
];

export default function TabBar({ active, onChange, bottomInset = 0, pendingCount = 0 }) {
  return (
    <View pointerEvents="box-none" style={[st.wrap, { bottom: Math.max(bottomInset, 12) }]}>
      <View style={st.bar}>
        {TABS.map((t) => {
          const selected = active === t.key;
          if (t.center) {
            return (
              <Pressable
                key={t.key}
                onPress={() => onChange(t.key)}
                accessibilityRole="button"
                accessibilityLabel="Yeni çiftçi"
                style={({ pressed }) => [st.center, selected && st.centerSel, pressed && { opacity: 0.85 }]}
              >
                <Plus color={C.ink} size={28} strokeWidth={2.5} />
              </Pressable>
            );
          }
          const color = selected ? C.accent : C.muted;
          return (
            <Pressable
              key={t.key}
              onPress={() => onChange(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={t.label}
              style={({ pressed }) => [st.item, pressed && { opacity: 0.7 }]}
            >
              <View>
                <t.Icon color={color} size={22} strokeWidth={selected ? 2.4 : 2} />
                {t.key === 'tests' && pendingCount > 0 ? <View style={st.dot} /> : null}
              </View>
              <Txt style={[st.label, { color, fontFamily: selected ? F.bold : F.semi }]} numberOfLines={1}>
                {t.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'stretch' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: C.card,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 6,
    height: 72,
  },
  item: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 12 },
  center: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
  },
  centerSel: { borderWidth: 3, borderColor: C.text },
  dot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.bekle,
    borderWidth: 1.5,
    borderColor: C.card,
  },
});
