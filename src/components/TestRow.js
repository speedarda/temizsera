import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { C, F, T } from '../theme';
import { cropLabel, fmtDate } from '../format';
import { Card, Txt, Badge } from './ui';

export const DECISION = {
  dur: { label: 'Dur', color: C.dur },
  bekle: { label: 'Bekle', color: C.bekle },
  uygula: { label: 'Uygula', color: C.uygula },
};

export const FINDING = {
  below: { label: 'Sınır altı', color: C.uygula },
  above: { label: 'Sınır üstü', color: C.bekle },
  not_registered: { label: 'Ruhsatsız', color: C.dur },
  banned: { label: 'Yasaklı', color: C.dur },
};

export function findingSummary(findings) {
  const n = (st) => findings.filter((f) => f.status === st).length;
  const parts = [];
  const red = n('not_registered') + n('banned');
  if (red) parts.push({ text: `${red} ruhsatsız/yasaklı`, color: C.dur });
  if (n('above')) parts.push({ text: `${n('above')} sınır üstü`, color: C.bekle });
  if (n('below')) parts.push({ text: `${n('below')} sınır altı`, color: C.uygula });
  return parts;
}

export default function TestRow({ test, farmerName, onPress }) {
  const d = test.decision ? DECISION[test.decision.value] : null;
  const parts = findingSummary(test.findings);
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${cropLabel(test.crop)} testi, ${farmerName || ''}`}
      style={{ gap: 12 }}
    >
      <View style={st.top}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 17 }} numberOfLines={1}>
            {farmerName || cropLabel(test.crop)}
          </Txt>
          <Txt style={[T.label, { color: C.muted }]}>
            {farmerName ? `${cropLabel(test.crop)} · ` : ''}Numune {fmtDate(test.sampled_at)}
          </Txt>
        </View>
        {d ? (
          <Badge label={d.label} color={d.color} />
        ) : (
          <View style={st.pending}>
            <View style={st.dot} />
            <Txt style={[T.small, { color: C.bekle }]}>Karar bekliyor</Txt>
          </View>
        )}
        <ChevronRight color={C.muted} size={20} />
      </View>
      <View style={st.parts}>
        {parts.map((p) => (
          <View key={p.text} style={st.part}>
            <View style={[st.sq, { backgroundColor: p.color }]} />
            <Txt style={[T.small, { color: C.text }]}>{p.text}</Txt>
          </View>
        ))}
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.bekle },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  part: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sq: { width: 10, height: 10, borderRadius: 3 },
});
