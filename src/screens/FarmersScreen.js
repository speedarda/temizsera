import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import * as api from '../api';
import useAsync from '../useAsync';
import { C, F, T } from '../theme';
import { CROPS, cropLabel, cropAreas, fmtNum, initials } from '../format';
import {
  Screen, Header, AssistantButton, Card, Pill, PillRow, StatCard, SearchBox, Txt, Empty, Loading, ErrorBox, Avatar, Badge,
} from '../components/ui';

const AVATAR_COLORS = [C.sage, C.sand, C.clay, C.olive];

export default function FarmersScreen({ nav }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all'); // all | <crop> | pending

  useEffect(() => {
    const t = setTimeout(() => setQ(search), 200);
    return () => clearTimeout(t);
  }, [search]);

  const all = useAsync(() => api.getFarmers(), [nav.refreshKey]);
  const list = useAsync(
    () =>
      api.getFarmers({
        search: q,
        crop: CROPS.includes(filter) ? filter : undefined,
        pending: filter === 'pending',
      }),
    [q, filter, nav.refreshKey]
  );

  const stats = useMemo(() => {
    const f = all.data || [];
    return {
      farmers: f.length,
      parcels: f.reduce((s, x) => s + x.parcels.length, 0),
      pending: f.reduce((s, x) => s + (x.pending_tests || 0), 0),
    };
  }, [all.data]);

  return (
    <Screen>
      <Header title="Çiftçiler" subtitle="TemizSera" right={<AssistantButton onPress={() => nav.push('assistant', { context: { screen: 'Çiftçiler' } })} />} />

      <View style={st.stats}>
        <StatCard value={all.data ? stats.farmers : '–'} label="Çiftçi" color={C.sage} />
        <StatCard value={all.data ? stats.parcels : '–'} label="Parsel" color={C.sand} />
        <StatCard value={all.data ? stats.pending : '–'} label="Karar bekleyen" color={C.clay} />
      </View>

      <SearchBox value={search} onChangeText={setSearch} placeholder="Çiftçi, ilçe veya ÇKS no ara" />

      <PillRow>
        <Pill label="Tümü" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {CROPS.map((c) => (
          <Pill key={c} label={cropLabel(c)} selected={filter === c} onPress={() => setFilter(c)} />
        ))}
        <Pill label="Karar bekleyen" selected={filter === 'pending'} onPress={() => setFilter('pending')} />
      </PillRow>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty title="Çiftçi bulunamadı" text="Aramayı ya da filtreyi değiştirin." />
      ) : (
        <View style={{ gap: 10, opacity: list.loading ? 0.6 : 1 }}>
          {list.data.map((f, i) => (
            <FarmerCard
              key={f.id}
              farmer={f}
              color={AVATAR_COLORS[i % AVATAR_COLORS.length]}
              onPress={() => nav.push('farmer', { id: f.id })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function FarmerCard({ farmer, color, onPress }) {
  const crops = cropAreas(farmer.parcels);
  const pending = farmer.pending_tests > 0;
  return (
    <Card onPress={onPress} accessibilityLabel={`${farmer.name}, ${farmer.district}`} style={{ gap: 14 }}>
      <View style={st.row}>
        <Avatar text={initials(farmer.name)} color={color} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 17 }} numberOfLines={1}>
            {farmer.name}
          </Txt>
          <Txt style={[T.label, { color: C.muted }]}>
            {farmer.district} · {farmer.parcels.length} parsel
          </Txt>
        </View>
        <ChevronRight color={C.muted} size={20} />
      </View>
      <View style={st.chips}>
        {crops.map((c) => (
          <Badge
            key={c.crop}
            label={`${cropLabel(c.crop)} ${fmtNum(c.area)} dk`}
            color={C.row}
            textColor={C.text}
            style={{ paddingVertical: 7, paddingHorizontal: 12 }}
          />
        ))}
        {pending ? (
          <View style={st.pending}>
            <View style={st.dot} />
            <Txt style={[T.small, { color: C.bekle }]}>Karar bekliyor</Txt>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.bekle },
});
