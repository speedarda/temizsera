import React, { useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Plus, Trash2, Info } from 'lucide-react-native';
import * as api from '../api';
import { C, F, T, R } from '../theme';
import { CROPS, cropLabel, joinTr } from '../format';
import { Screen, Header, Card, Pill, PillRow, Field, Txt, Button } from '../components/ui';

const DISTRICTS = ['Kumluca', 'Demre', 'Finike', 'Kaş', 'Serik', 'Aksu', 'Elmalı'];

let pid = 0;
const newParcel = () => ({ key: `n${++pid}`, type: 'sera', area_da: '', crop: null });

export default function NewFarmerScreen({ nav }) {
  const [name, setName] = useState('');
  const [district, setDistrict] = useState('');
  const [cks, setCks] = useState('');
  const [parcels, setParcels] = useState([newParcel()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [tried, setTried] = useState(false);
  const busy = useRef(false);

  const update = (key, patch) => setParcels((ps) => ps.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  const remove = (key) => setParcels((ps) => ps.filter((p) => p.key !== key));

  const crops = useMemo(() => [...new Set(parcels.map((p) => p.crop).filter(Boolean))], [parcels]);

  const area = (p) => Number(String(p.area_da).replace(',', '.'));
  const problems = [];
  if (!name.trim()) problems.push('Ad soyad girin');
  if (!district.trim()) problems.push('İlçe girin');
  parcels.forEach((p, i) => {
    if (!(area(p) > 0)) problems.push(`Parsel ${i + 1}: dekar girin`);
    if (!p.crop) problems.push(`Parsel ${i + 1}: ürün seçin`);
  });

  const save = async () => {
    setTried(true);
    if (problems.length || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      const f = await api.createFarmer({
        name: name.trim(),
        district: district.trim(),
        cks_no: cks.trim() || undefined,
        parcels: parcels.map((p) => ({ type: p.type, area_da: area(p), crop: p.crop })),
      });
      nav.bump();
      nav.replaceWithFarmer(f.id);
    } catch (e) {
      setError(e.message);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Header title="Yeni çiftçi" subtitle="Kayıt" />

      <Card style={{ gap: 16 }}>
        <Field label="Ad soyad" value={name} onChangeText={setName} placeholder="Örn. Çiftçi A. K." autoCapitalize="words" />
        <View style={{ gap: 10 }}>
          <Field label="İlçe" value={district} onChangeText={setDistrict} placeholder="İlçe yazın ya da seçin" />
          <PillRow>
            {DISTRICTS.map((d) => (
              <Pill key={d} small label={d} selected={district === d} onPress={() => setDistrict(d)} />
            ))}
          </PillRow>
        </View>
        <Field
          label="ÇKS no"
          optional
          value={cks}
          onChangeText={setCks}
          placeholder="Çiftçi Kayıt Sistemi no"
          keyboardType="numbers-and-punctuation"
        />
      </Card>

      <View style={st.secHead}>
        <Txt style={T.h2}>Parseller</Txt>
        <Txt style={[T.label, { color: C.muted }]}>{parcels.length} parsel</Txt>
      </View>

      {parcels.map((p, i) => (
        <Card key={p.key} color={C.sand} style={{ gap: 14 }}>
          <View style={st.parcelHead}>
            <Txt style={{ fontFamily: F.bold, fontSize: 17, color: C.ink }}>Parsel {i + 1}</Txt>
            {parcels.length > 1 ? (
              <Pressable
                onPress={() => remove(p.key)}
                accessibilityRole="button"
                accessibilityLabel={`Parsel ${i + 1} sil`}
                style={({ pressed }) => [st.iconBtn, pressed && { opacity: 0.7 }]}
              >
                <Trash2 color={C.ink} size={20} />
              </Pressable>
            ) : null}
          </View>

          <View style={st.typeRow}>
            {[
              ['sera', 'Sera'],
              ['tarla', 'Tarla'],
            ].map(([k, l]) => (
              <Pill
                key={k}
                tone="light"
                label={l}
                selected={p.type === k}
                onPress={() => update(p.key, { type: k })}
                style={{ flex: 1 }}
              />
            ))}
            <View style={st.areaBox}>
              <Field
                label=""
                value={String(p.area_da)}
                onChangeText={(v) => update(p.key, { area_da: v.replace(/[^0-9.,]/g, '') })}
                placeholder="0"
                keyboardType="decimal-pad"
                style={st.areaInput}
                accessibilityLabel={`Parsel ${i + 1} dekar`}
              />
              <Txt style={[T.label, { color: C.ink, position: 'absolute', right: 16, top: 15 }]}>dk</Txt>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Txt style={[T.label, { color: C.ink, opacity: 0.7 }]}>Ürün</Txt>
            <View style={st.cropGrid}>
              {CROPS.map((c) => (
                <Pill
                  key={c}
                  tone="light"
                  label={cropLabel(c)}
                  selected={p.crop === c}
                  onPress={() => update(p.key, { crop: c })}
                />
              ))}
            </View>
          </View>
        </Card>
      ))}

      <Pressable
        onPress={() => setParcels((ps) => [...ps, newParcel()])}
        accessibilityRole="button"
        style={({ pressed }) => [st.addParcel, pressed && { opacity: 0.75 }]}
      >
        <Plus color={C.text} size={20} />
        <Txt style={{ fontFamily: F.bold, fontSize: 15 }}>Parsel ekle</Txt>
      </Pressable>

      {crops.length > 1 ? (
        <Card color={C.olive} style={st.note}>
          <Info color={C.ink} size={20} style={{ marginTop: 1 }} />
          <Txt style={{ flex: 1, color: C.ink, fontFamily: F.medium, fontSize: 14, lineHeight: 20 }}>
            Bu çiftçide birden çok ürün var ({joinTr(crops.map((c) => cropLabel(c).toLocaleLowerCase('tr-TR')))}). İlaç
            listesinde her ürün ayrı kontrol edilir; bir üründe ruhsatlı ilaç diğerinde ruhsatsız olabilir.
          </Txt>
        </Card>
      ) : null}

      {tried && problems.length ? (
        <Txt style={[T.label, { color: C.dur }]}>{problems.join(' · ')}</Txt>
      ) : null}
      {error ? <Txt style={[T.label, { color: C.dur }]}>{error}</Txt> : null}

      <Button label="Kaydet" onPress={save} loading={saving} />
    </Screen>
  );
}

const st = StyleSheet.create({
  secHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 },
  parcelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  iconBtn: {
    width: 48,
    height: 48,
    marginVertical: -8,
    marginRight: -8,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  areaBox: { width: 104, justifyContent: 'center' },
  areaInput: { backgroundColor: 'rgba(26,28,25,0.08)', color: C.ink, borderRadius: R.pill, paddingRight: 36, minHeight: 48, fontFamily: F.bold },
  cropGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addParcel: {
    minHeight: 56,
    borderRadius: R.pill,
    borderWidth: 1.5,
    borderColor: C.line,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});
