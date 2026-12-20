import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Warehouse, Sprout, FlaskConical } from 'lucide-react-native';
import * as api from '../api';
import useAsync from '../useAsync';
import { C, F, T, R } from '../theme';
import { cropLabel, cropAreas, fmtNum, initials, totalArea } from '../format';
import { Screen, Header, AssistantButton, Card, Txt, Button, SectionTitle, Loading, ErrorBox, Avatar, Empty } from '../components/ui';
import TestRow from '../components/TestRow';

export default function FarmerDetailScreen({ nav, params }) {
  const farmer = useAsync(() => api.getFarmer(params.id), [params.id, nav.refreshKey]);
  const tests = useAsync(() => api.getTests({ farmer_id: params.id }), [params.id, nav.refreshKey]);

  if (farmer.error) {
    return (
      <Screen>
        <Header title="Çiftçi" onBack={nav.back} />
        <ErrorBox error={farmer.error} onRetry={farmer.reload} />
      </Screen>
    );
  }
  if (!farmer.data) {
    return (
      <Screen>
        <Header title="Çiftçi" onBack={nav.back} />
        <Loading />
      </Screen>
    );
  }

  const f = farmer.data;
  const crops = cropAreas(f.parcels);
  const pendingTests = (tests.data || []).filter((t) => !t.decision);
  const decided = (tests.data || []).filter((t) => t.decision);

  return (
    <Screen>
      <Header title={f.name} subtitle="Çiftçi" onBack={nav.back} right={<AssistantButton onPress={() => nav.push('assistant', { context: { screen: 'Çiftçi detayı', farmer: f } })} />} />

      <Card color={C.sage} style={{ gap: 16 }}>
        <View style={st.row}>
          <Avatar text={initials(f.name)} color={C.sageIn} size={56} />
          <View style={{ flex: 1 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{f.district}</Txt>
            <Txt style={[T.label, { color: C.ink, opacity: 0.7 }]}>
              {f.cks_no ? `ÇKS ${f.cks_no}` : 'ÇKS no girilmemiş'}
            </Txt>
          </View>
        </View>
        <View style={st.kpis}>
          <Kpi value={f.parcels.length} label="Parsel" />
          <Kpi value={fmtNum(totalArea(f.parcels))} label="Dekar" />
          <Kpi value={crops.length} label="Ürün" />
        </View>
      </Card>

      <Button
        label="İlaç kontrolüne git"
        icon={(c) => <FlaskConical color={c} size={20} />}
        onPress={() => nav.tab('pesticides', { farmerId: f.id })}
      />

      <SectionTitle>Parseller</SectionTitle>
      <Card style={{ gap: 8, padding: 10 }}>
        {f.parcels.map((p, i) => (
          <View key={p.id} style={st.parcel}>
            <View style={st.parcelIcon}>
              {p.type === 'sera' ? <Warehouse color={C.ink} size={20} /> : <Sprout color={C.ink} size={20} />}
            </View>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: F.bold, fontSize: 16 }}>{cropLabel(p.crop)}</Txt>
              <Txt style={[T.label, { color: C.muted }]}>
                Parsel {i + 1} · {p.type === 'sera' ? 'Sera' : 'Tarla'}
              </Txt>
            </View>
            <Txt style={{ fontFamily: F.xbold, fontSize: 20 }}>
              {fmtNum(p.area_da)}
              <Txt style={[T.label, { color: C.muted }]}> dk</Txt>
            </Txt>
          </View>
        ))}
      </Card>

      <SectionTitle>Testler</SectionTitle>
      {tests.loading && !tests.data ? (
        <Loading />
      ) : (tests.data || []).length === 0 ? (
        <Card>
          <Empty title="Henüz test yok" text="Bu çiftçiye ait laboratuvar sonucu bulunmuyor." />
        </Card>
      ) : (
        <View style={{ gap: 10 }}>
          {[...pendingTests, ...decided].map((t) => (
            <TestRow key={t.id} test={t} onPress={() => nav.push('test', { id: t.id })} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Kpi({ value, label }) {
  return (
    <View style={st.kpi}>
      <Txt style={{ fontFamily: F.xbold, fontSize: 28, color: C.ink, letterSpacing: -0.5 }}>{value}</Txt>
      <Txt style={[T.small, { color: C.ink, opacity: 0.7 }]}>{label}</Txt>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  kpis: { flexDirection: 'row', gap: 8 },
  kpi: { flex: 1, backgroundColor: C.sageIn, borderRadius: R.inner, padding: 12 },
  parcel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.row,
    borderRadius: R.inner,
    padding: 12,
    minHeight: 64,
  },
  parcelIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.olive,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
