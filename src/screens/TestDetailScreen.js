import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, TextInput } from 'react-native';
import Svg, { Rect, Line } from 'react-native-svg';
import { OctagonX, Hourglass, CircleCheck, Info } from 'lucide-react-native';
import * as api from '../api';
import useAsync from '../useAsync';
import { C, F, T, R } from '../theme';
import { cropLabel, fmtDate, fmtDateTime, fmtMg, fmtNum, locative } from '../format';
import { Screen, Header, AssistantButton, Card, Txt, Button, SectionTitle, Loading, ErrorBox, Badge } from '../components/ui';
import { DECISION, FINDING } from '../components/TestRow';

const CHOICES = [
  { value: 'dur', Icon: OctagonX },
  { value: 'bekle', Icon: Hourglass },
  { value: 'uygula', Icon: CircleCheck },
];

function AiYorum({ test, onUseNote }) {
  const [state, setState] = useState({ loading: false, data: null, error: null, used: false });
  if (!api.AI_ENABLED) return null;
  const run = async () => {
    setState({ loading: true, data: null, error: null, used: false });
    try {
      setState({ loading: false, data: await api.aiTestYorum(test), error: null, used: false });
    } catch (e) {
      setState({ loading: false, data: null, error: e.message, used: false });
    }
  };
  const d = state.data;
  const rec = d && DECISION[d.oneri];
  return (
    <Card style={{ gap: 12 }}>
      <View style={st.aiHead}>
        <Txt style={[T.h2, { flex: 1 }]}>Yapay zekâ yorumu</Txt>
        {rec ? <Badge label={`Öneri: ${rec.label}`} color={rec.color} /> : null}
      </View>
      {d ? (
        <>
          <Txt style={{ lineHeight: 22 }}>{d.ozet}</Txt>
          {d.maddeler.map((m) => (
            <Txt key={m.ad} style={[T.body, { color: C.muted, lineHeight: 21 }]}>
              <Txt style={{ fontFamily: F.bold }}>{m.ad}: </Txt>
              {m.yorum}
            </Txt>
          ))}
          {d.not_taslagi ? (
            <View style={st.aiNote}>
              <Txt style={[T.small, { color: C.muted }]}>Not taslağı</Txt>
              <Txt style={{ lineHeight: 21 }}>{d.not_taslagi}</Txt>
              <Pressable
                onPress={() => {
                  onUseNote(d.not_taslagi);
                  setState((s) => ({ ...s, used: true }));
                }}
                accessibilityRole="button"
                style={st.aiLink}
              >
                <Txt style={[T.label, { color: C.accent }]}>{state.used ? 'Not alanına yazıldı' : 'Notu kullan'}</Txt>
              </Pressable>
            </View>
          ) : null}
          <Txt style={[T.small, { color: C.muted }]}>Öneridir; kararı siz verirsiniz.</Txt>
        </>
      ) : (
        <Txt style={[T.body, { color: C.muted }]}>
          Sonucu sınırlar ve ruhsat durumuyla birlikte kısaca açıklar, karar notu için taslak yazar.
        </Txt>
      )}
      {state.error ? <Txt style={[T.label, { color: C.dur }]}>{state.error}</Txt> : null}
      <Button variant="secondary" label={d ? 'Yeniden yorumla' : 'Yorum al'} onPress={run} loading={state.loading} />
    </Card>
  );
}

export default function TestDetailScreen({ nav, params }) {
  const data = useAsync(async () => {
    const test = await api.getTest(params.id);
    const farmer = await api.getFarmer(test.farmer_id).catch(() => null);
    return { test, farmer };
  }, [params.id]);

  const [value, setValue] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    const d = data.data?.test.decision;
    if (d) {
      setValue(d.value);
      setNote(d.note || '');
      setSaved(d);
    }
  }, [data.data]);

  if (data.error) {
    return (
      <Screen>
        <Header title="Test" onBack={nav.back} />
        <ErrorBox error={data.error} onRetry={data.reload} />
      </Screen>
    );
  }
  if (!data.data) {
    return (
      <Screen>
        <Header title="Test" onBack={nav.back} />
        <Loading />
      </Screen>
    );
  }

  const { test, farmer } = data.data;
  const parcelIdx = farmer ? farmer.parcels.findIndex((p) => p.id === test.parcel_id) : -1;
  const parcel = parcelIdx >= 0 ? farmer.parcels[parcelIdx] : null;
  const dirty = !saved || saved.value !== value || (saved.note || '') !== note;

  const save = async () => {
    if (!value || saving) return;
    setSaving(true);
    setError(null);
    try {
      const d = await api.saveDecision(test.id, { value, note: note.trim() });
      setSaved(d);
      setNote(d.note || '');
      nav.bump();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen scrollRef={scrollRef}>
      <Header
        title={`${cropLabel(test.crop)} testi`}
        subtitle="Laboratuvar sonucu"
        onBack={nav.back}
        right={<AssistantButton onPress={() => nav.push('assistant', { context: { screen: 'Test detayı', test: { ...test, farmer_name: farmer?.name } } })} />}
      />

      <Card color={C.clay} style={{ gap: 14 }}>
        <View style={st.grid}>
          <Info2 label="Çiftçi" value={farmer ? `${farmer.name}` : '—'} />
          <Info2 label="Parsel" value={parcel ? `Parsel ${parcelIdx + 1} · ${parcel.type === 'sera' ? 'Sera' : 'Tarla'} · ${fmtNum(parcel.area_da)} dk` : '—'} />
          <Info2 label="Ürün" value={cropLabel(test.crop)} />
          <Info2 label="Numune tarihi" value={fmtDate(test.sampled_at)} />
        </View>
      </Card>

      <SectionTitle right={<Legend />}>Bulunan maddeler</SectionTitle>
      <View style={{ gap: 10 }}>
        {test.findings.map((f) => (
          <FindingRow key={f.substance} f={f} crop={test.crop} />
        ))}
      </View>

      <AiYorum test={test} onUseNote={(t) => setNote(t)} />

      <SectionTitle>Mühendis kararı</SectionTitle>
      <Card style={{ gap: 14 }}>
        <View style={st.choices}>
          {CHOICES.map(({ value: v, Icon }) => {
            const on = value === v;
            const d = DECISION[v];
            return (
              <Pressable
                key={v}
                onPress={() => setValue(v)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={d.label}
                style={({ pressed }) => [
                  st.choice,
                  { backgroundColor: on ? d.color : C.row, borderColor: on ? d.color : C.row },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Icon color={on ? C.ink : d.color} size={26} strokeWidth={2.4} />
                <Txt style={{ fontFamily: F.xbold, fontSize: 17, color: on ? C.ink : C.text }}>{d.label}</Txt>
              </Pressable>
            );
          })}
        </View>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Not (ör. 5 gün sonra tekrar numune)"
          placeholderTextColor={C.muted}
          multiline
          style={st.note}
          onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 250)}
        />

        <View style={st.hint}>
          <Info color={C.muted} size={16} />
          <Txt style={[T.small, { color: C.muted, flex: 1 }]}>
            Karar mühendisindir; sistem yalnızca veriyi gösterir.
          </Txt>
        </View>

        {saved && !dirty ? (
          <View style={st.savedRow}>
            <Badge label={DECISION[saved.value].label} color={DECISION[saved.value].color} />
            <Txt style={[T.label, { color: C.muted }]}>Kaydedildi · {fmtDateTime(saved.decided_at)}</Txt>
          </View>
        ) : null}
        {error ? <Txt style={[T.label, { color: C.dur }]}>{error}</Txt> : null}

        <Button
          label={saved ? 'Kararı güncelle' : 'Kararı kaydet'}
          onPress={save}
          disabled={!value || !dirty}
          loading={saving}
        />
      </Card>
    </Screen>
  );
}

function Info2({ label, value }) {
  return (
    <View style={st.cell}>
      <Txt style={[T.small, { color: C.ink, opacity: 0.65 }]}>{label}</Txt>
      <Txt style={{ fontFamily: F.bold, fontSize: 15, color: C.ink }}>{value}</Txt>
    </View>
  );
}

function Legend() {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {[
        [C.uygula, 'Altı'],
        [C.bekle, 'Üstü'],
        [C.dur, 'Ruhsatsız'],
      ].map(([c, l]) => (
        <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c }} />
          <Txt style={[T.small, { color: C.muted }]}>{l}</Txt>
        </View>
      ))}
    </View>
  );
}

function FindingRow({ f, crop }) {
  const meta = FINDING[f.status];
  const ratio = f.mrl_mgkg > 0 ? f.value_mgkg / f.mrl_mgkg : 0;
  const scale = Math.max(2, ratio * 1.1);
  const fill = Math.min(ratio / scale, 1);
  const limitPct = `${(1 / scale) * 100}%`;
  const red = f.status === 'not_registered' || f.status === 'banned';

  return (
    <Card style={{ gap: 12 }}>
      <View style={st.fHead}>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>{f.substance}</Txt>
          {red ? (
            <Txt style={[T.small, { color: C.dur }]}>
              {f.status === 'banned' ? 'Yasaklı madde' : `${cropLabel(locative(crop))} ruhsatsız`}
            </Txt>
          ) : null}
        </View>
        <Badge label={meta.label} color={meta.color} />
      </View>

      <View style={st.nums}>
        <View>
          <Txt style={{ fontFamily: F.xbold, fontSize: 30, letterSpacing: -0.8, color: red ? C.dur : f.status === 'above' ? C.bekle : C.text }}>
            {fmtMg(f.value_mgkg)}
          </Txt>
          <Txt style={[T.small, { color: C.muted }]}>bulunan mg/kg</Txt>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Txt style={{ fontFamily: F.bold, fontSize: 20 }}>{fmtMg(f.mrl_mgkg)}</Txt>
          <Txt style={[T.small, { color: C.muted }]}>{f.mrl_default ? 'varsayılan sınır' : 'yasal sınır (TR)'}</Txt>
        </View>
      </View>

      <View>
        <Svg width="100%" height={22}>
          <Rect x="0" y="5" width="100%" height="12" rx="6" fill={C.row} />
          <Rect x="0" y="5" width={`${Math.max(fill * 100, 2)}%`} height="12" rx="6" fill={meta.color} />
          <Line x1={limitPct} x2={limitPct} y1="0" y2="22" stroke={C.text} strokeWidth="2" />
        </Svg>
        <View style={st.scale}>
          <Txt style={[T.small, { color: C.muted }]}>0</Txt>
          <Txt style={[T.small, { color: C.text, position: 'absolute', left: limitPct, marginLeft: -16 }]}>sınır</Txt>
          <Txt style={[T.small, { color: C.muted }]}>oran %{Math.round(ratio * 100)}</Txt>
        </View>
      </View>
    </Card>
  );
}

const st = StyleSheet.create({
  aiHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aiNote: { backgroundColor: C.row, borderRadius: R.inner, padding: 14, gap: 6 },
  aiLink: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  cell: { width: '50%', paddingRight: 8, gap: 2 },
  fHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nums: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  scale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, minHeight: 16 },
  choices: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    minHeight: 84,
    borderRadius: R.card,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  note: {
    backgroundColor: C.row,
    borderRadius: R.inner,
    minHeight: 88,
    padding: 14,
    paddingTop: 14,
    color: C.text,
    fontFamily: F.medium,
    fontSize: 15,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
