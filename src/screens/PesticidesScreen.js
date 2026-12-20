import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Check, X, Ban, TriangleAlert, ChevronDown, ChevronUp } from 'lucide-react-native';
import * as api from '../api';
import useAsync from '../useAsync';
import { C, F, T, R } from '../theme';
import { cropLabel, cropAreas, fmtNum, locative, joinTr } from '../format';
import { Screen, Header, Card, Pill, PillRow, Txt, Badge, Loading, ErrorBox, Empty } from '../components/ui';

const FILTERS = [
  ['all', 'Tümü'],
  ['ok', 'Hepsine uygun'],
  ['warn', 'Uyarılı'],
  ['banned', 'Yasaklı'],
];

const kind = (p) => {
  if (p.banned) return 'banned';
  if ((p.results || []).every((r) => r.status === 'ok')) return 'ok';
  return 'warn';
};

export default function PesticidesScreen({ nav, params }) {
  const farmers = useAsync(() => api.getFarmers(), [nav.refreshKey]);
  const farmerId = nav.selectedFarmerId || farmers.data?.[0]?.id;
  const farmer = (farmers.data || []).find((f) => f.id === farmerId);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const scrollRef = useRef(null);

  const list = useAsync(
    () => (farmerId ? api.getPesticides({ farmer_id: farmerId }) : Promise.resolve(null)),
    [farmerId]
  );

  useEffect(() => setSelected(null), [farmerId]);

  const shown = useMemo(
    () => (list.data || []).filter((p) => filter === 'all' || kind(p) === filter),
    [list.data, filter]
  );
  const sel = (list.data || []).find((p) => p.id === selected);

  const choose = (p) => {
    const next = selected === p.id ? null : p.id;
    setSelected(next);
    if (next && p.cross_warning) scrollRef.current?.scrollTo?.({ y: 0, animated: true });
  };

  const pickFarmer = (id) => nav.setSelectedFarmerId(id);

  return (
    <Screen scrollRef={scrollRef}>
      <Header title="İlaçlar" subtitle="Ruhsat kontrolü" />

      {sel?.cross_warning ? <CrossWarning p={sel} /> : null}

      {farmers.error ? <ErrorBox error={farmers.error} onRetry={farmers.reload} /> : null}

      {farmer ? (
        <Card color={C.sage} style={{ gap: 12 }}>
          <View>
            <Txt style={[T.label, { color: C.ink, opacity: 0.7 }]}>Seçili çiftçi</Txt>
            <Txt style={{ fontFamily: F.bold, fontSize: 20, color: C.ink }}>
              {farmer.name} · {farmer.district}
            </Txt>
          </View>
          <View style={st.wrap}>
            {cropAreas(farmer.parcels).map((c) => (
              <Badge key={c.crop} label={`${cropLabel(c.crop)} ${fmtNum(c.area)} dk`} color={C.sageIn} style={{ paddingVertical: 7, paddingHorizontal: 12 }} />
            ))}
          </View>
        </Card>
      ) : farmers.loading ? (
        <Loading />
      ) : null}

      {farmers.data && farmers.data.length > 1 ? (
        <PillRow>
          {farmers.data.map((f) => (
            <Pill
              key={f.id}
              small
              label={f.name.replace(/^Çiftçi\s+/, '')}
              selected={f.id === farmerId}
              onPress={() => pickFarmer(f.id)}
            />
          ))}
        </PillRow>
      ) : null}

      <PillRow>
        {FILTERS.map(([k, l]) => (
          <Pill key={k} small label={l} selected={filter === k} onPress={() => setFilter(k)} />
        ))}
      </PillRow>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty title="Bu filtrede ilaç yok" />
      ) : (
        <View style={{ gap: 10, opacity: list.loading ? 0.6 : 1 }}>
          {shown.map((p) => (
            <PesticideRow key={p.id} p={p} open={selected === p.id} onPress={() => choose(p)} />
          ))}
        </View>
      )}

      <Txt style={[T.small, { color: C.muted, textAlign: 'center' }]}>
        Demo verisi · ruhsat bilgileri örnektir
      </Txt>
    </Screen>
  );
}

function CrossWarning({ p }) {
  const ok = p.results.filter((r) => r.status === 'ok').map((r) => locative(r.crop));
  const no = p.results.filter((r) => r.status === 'not_registered').map((r) => locative(r.crop));
  return (
    <Card color={C.dur} style={st.warn}>
      <TriangleAlert color={C.ink} size={24} />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt style={{ fontFamily: F.xbold, fontSize: 13, color: C.ink, letterSpacing: 0.4 }}>ÇAPRAZ UYARI</Txt>
        <Txt style={{ fontFamily: F.bold, fontSize: 17, lineHeight: 23, color: C.ink }}>
          {p.active_substance} {joinTr(ok)} uygun, {joinTr(no)} değil. Bu çiftçide {ok.length + no.length > 2 ? 'hepsi' : 'ikisi de'} var.
        </Txt>
      </View>
    </Card>
  );
}

function PesticideRow({ p, open, onPress }) {
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={p.active_substance}
      style={[{ gap: 12 }, open && { borderWidth: 1.5, borderColor: C.accent, padding: 16.5 }]}
    >
      <View style={st.head}>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>{p.active_substance}</Txt>
          <Txt style={[T.label, { color: C.muted }]} numberOfLines={1}>
            {p.trade_names.join(', ')}
          </Txt>
        </View>
        {p.cross_warning ? <TriangleAlert color={C.dur} size={20} /> : null}
        {open ? <ChevronUp color={C.muted} size={20} /> : <ChevronDown color={C.muted} size={20} />}
      </View>

      <View style={st.wrap}>
        {p.banned ? (
          <Badge label="Yasaklı" color={C.dur} icon={(c) => <Ban color={c} size={14} strokeWidth={2.5} />} />
        ) : (
          (p.results || []).map((r) =>
            r.status === 'ok' ? (
              <Badge
                key={r.crop}
                label={`${cropLabel(r.crop)} · hasada ${r.phi_days} gün`}
                color={C.uygula}
                icon={(c) => <Check color={c} size={14} strokeWidth={3} />}
              />
            ) : (
              <Badge
                key={r.crop}
                label={cropLabel(r.crop)}
                color={C.dur}
                icon={(c) => <X color={c} size={14} strokeWidth={3} />}
              />
            )
          )
        )}
      </View>

      {open ? (
        <View style={st.detail}>
          {p.banned ? (
            <Txt style={{ color: C.text, fontFamily: F.medium }}>
              {p.banned_since ? `${new Date(p.banned_since).getFullYear()} yılından beri yasaklı. ` : 'Yasaklı. '}
              Hiçbir üründe kullanılamaz.
            </Txt>
          ) : p.registrations.length === 0 ? (
            <Txt style={{ color: C.muted }}>Ruhsat kaydı yok.</Txt>
          ) : (
            p.registrations.map((r) => (
              <View key={r.crop + r.pest} style={st.reg}>
                <Txt style={{ fontFamily: F.bold, width: 72 }}>{cropLabel(r.crop)}</Txt>
                <Txt style={[T.label, { flex: 1, color: C.muted }]}>
                  {r.pest} · {r.dose}
                </Txt>
                <Txt style={{ fontFamily: F.bold }}>{r.phi_days} gün</Txt>
              </View>
            ))
          )}
        </View>
      ) : null}
    </Card>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  warn: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  detail: { backgroundColor: C.row, borderRadius: R.inner, padding: 12, gap: 10 },
  reg: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
});
