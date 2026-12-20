import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, TextInput, Pressable } from "react-native";
import {
  Check,
  X,
  Ban,
  TriangleAlert,
  ChevronDown,
  ChevronUp,
  Hourglass,
  Camera,
  Image as ImageIcon,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import * as api from "../api";
import useAsync from "../useAsync";
import { C, F, T, R } from "../theme";
import { cropLabel, cropAreas, fmtNum, locative, joinTr } from "../format";
import {
  Screen,
  Header,
  AssistantButton,
  Card,
  Pill,
  PillRow,
  Txt,
  Badge,
  Loading,
  ErrorBox,
  Empty,
  SearchBox,
  Button,
} from "../components/ui";

const FILTERS = [
  ["all", "Tümü"],
  ["ok", "Hepsine uygun"],
  ["warn", "Uyarılı"],
  ["banned", "Yasaklı"],
];
const QUICK_DAYS = [5, 12, 20];
const PAGE = 30;
const trDate = (iso) => (iso ? iso.split("-").reverse().join(".") : "");

export default function PesticidesScreen({ nav }) {
  const farmers = useAsync(() => api.getFarmers(), [nav.refreshKey]);
  const pests = useAsync(() => api.getPests(), []);
  const info = useAsync(() => api.getDataInfo(), []);
  const farmerId = nav.selectedFarmerId || farmers.data?.[0]?.id;
  const farmer = (farmers.data || []).find((f) => f.id === farmerId);

  const [filter, setFilter] = useState("all");
  const [pest, setPest] = useState(null);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [days, setDays] = useState("");
  const [selected, setSelected] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  const scrollRef = useRef(null);
  const [pickOpen, setPickOpen] = useState(false);
  const [label, setLabel] = useState({
    loading: false,
    data: null,
    error: null,
  });
  const farmerCrops = farmer
    ? cropAreas(farmer.parcels).map((c) => c.crop)
    : ["biber"];

  const readLabel = async (source) => {
    setPickOpen(false);
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setLabel({
          loading: false,
          data: null,
          error:
            source === "camera"
              ? "Kamera izni verilmedi."
              : "Galeri izni verilmedi.",
        });
        return;
      }
      const opts = {
        mediaTypes: ["images"],
        base64: true,
        quality: 0.6,
        allowsEditing: false,
      };
      const res =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(opts)
          : await ImagePicker.launchImageLibraryAsync(opts);
      if (res.canceled || !res.assets?.length) return;
      setLabel({ loading: true, data: null, error: null });
      const { base64, mediaType } = await assetBase64(res.assets[0]);
      const out = await api.aiEtiket({
        image_base64: base64,
        media_type: mediaType,
        crops: farmerCrops,
      });
      setLabel({ loading: false, data: out, error: null });
      if (out.arama) setSearch(out.arama);
    } catch (e) {
      setLabel({
        loading: false,
        data: null,
        error: e.message || "Etiket okunamadı.",
      });
    }
  };

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const harvest = days === "" ? undefined : Number(days);
  const list = useAsync(
    () =>
      farmerId
        ? api.getPesticides({
            farmer_id: farmerId,
            pest: pest || undefined,
            search: q || undefined,
            harvest_days: harvest,
            status: filter,
          })
        : Promise.resolve(null),
    [farmerId, pest, q, harvest, filter],
  );

  useEffect(() => setSelected(null), [farmerId]);
  useEffect(() => setLimit(PAGE), [farmerId, pest, q, filter]);

  const all = list.data || [];
  const shown = all.slice(0, limit);
  const sel = all.find((p) => p.id === selected);

  const choose = (p) => {
    const next = selected === p.id ? null : p.id;
    setSelected(next);
    if (next && p.cross_warning)
      scrollRef.current?.scrollTo?.({ y: 0, animated: true });
  };

  return (
    <Screen scrollRef={scrollRef}>
      <Header
        title="İlaçlar"
        subtitle="Ruhsat kontrolü"
        right={
          <AssistantButton
            onPress={() =>
              nav.push("assistant", {
                context: {
                  screen: "İlaçlar",
                  farmer,
                  pesticide: sel?.active_substance,
                },
              })
            }
          />
        }
      />

      {sel?.cross_warning ? <CrossWarning p={sel} /> : null}

      {farmers.error ? (
        <ErrorBox error={farmers.error} onRetry={farmers.reload} />
      ) : null}

      {farmer ? (
        <Card color={C.sage} style={{ gap: 12 }}>
          <View>
            <Txt style={[T.label, { color: C.ink, opacity: 0.7 }]}>
              Seçili çiftçi
            </Txt>
            <Txt style={{ fontFamily: F.bold, fontSize: 20, color: C.ink }}>
              {farmer.name} · {farmer.district}
            </Txt>
          </View>
          <View style={st.wrap}>
            {cropAreas(farmer.parcels).map((c) => (
              <Badge
                key={c.crop}
                label={`${cropLabel(c.crop)} ${fmtNum(c.area)} dk`}
                color={C.sageIn}
                style={{ paddingVertical: 7, paddingHorizontal: 12 }}
              />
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
              label={f.name.replace(/^Çiftçi\s+/, "")}
              selected={f.id === farmerId}
              onPress={() => nav.setSelectedFarmerId(f.id)}
            />
          ))}
        </PillRow>
      ) : null}

      <View style={st.searchRow}>
        <View style={{ flex: 1 }}>
          <SearchBox
            value={search}
            onChangeText={setSearch}
            placeholder="Etken madde ya da ticari ad"
          />
        </View>
        {api.AI_ENABLED ? (
          <Pressable
            onPress={() => setPickOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Etiketten oku"
            style={({ pressed }) => [
              st.camBtn,
              pickOpen && { backgroundColor: C.row },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Camera color={C.text} size={22} />
          </Pressable>
        ) : null}
      </View>

      {pickOpen || label.loading || label.data || label.error ? (
        <LabelCard
          state={label}
          open={pickOpen}
          onPick={readLabel}
          onClose={() => {
            setPickOpen(false);
            setLabel({ loading: false, data: null, error: null });
          }}
        />
      ) : null}

      {pests.data ? (
        <PillRow>
          <Pill
            small
            label="Tüm zararlılar"
            selected={!pest}
            onPress={() => setPest(null)}
          />
          {pests.data.map((p) => (
            <Pill
              key={p.key}
              small
              label={p.label}
              selected={pest === p.key}
              onPress={() => setPest(pest === p.key ? null : p.key)}
            />
          ))}
        </PillRow>
      ) : null}

      <Card style={st.days}>
        <Txt style={[T.label, { color: C.muted, flex: 1 }]}>
          Hasada kaç gün var?
        </Txt>
        <TextInput
          value={days}
          onChangeText={(v) => setDays(v.replace(/[^0-9]/g, "").slice(0, 3))}
          placeholder="—"
          placeholderTextColor={C.muted}
          keyboardType="number-pad"
          accessibilityLabel="Hasada kalan gün"
          style={st.daysInput}
        />
        {QUICK_DAYS.map((d) => (
          <Pill
            key={d}
            small
            label={String(d)}
            selected={days === String(d)}
            onPress={() => setDays(days === String(d) ? "" : String(d))}
            style={{ paddingHorizontal: 12 }}
          />
        ))}
      </Card>

      <PillRow>
        {FILTERS.map(([k, l]) => (
          <Pill
            key={k}
            small
            label={l}
            selected={filter === k}
            onPress={() => setFilter(k)}
          />
        ))}
      </PillRow>

      {list.error ? (
        <ErrorBox error={list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <Loading />
      ) : all.length === 0 ? (
        <Empty
          title="Pestisit bulunamadı"
          text={
            q
              ? "Adı kontrol edin; ticari ad yalnızca ruhsatlı ürünlerde tanınır."
              : "Filtreyi değiştirin."
          }
        />
      ) : (
        <View style={{ gap: 10, opacity: list.loading ? 0.6 : 1 }}>
          <Txt style={[T.small, { color: C.muted }]}>
            {all.length} pestisit
            {harvest !== undefined ? ` · hasada ${harvest} gün` : ""}
          </Txt>
          {shown.map((p) => (
            <PesticideRow
              key={p.id}
              p={p}
              open={selected === p.id}
              onPress={() => choose(p)}
              pest={pest}
              harvest={harvest}
            />
          ))}
          {all.length > limit ? (
            <Button
              variant="secondary"
              label={`Daha fazla göster (${all.length - limit})`}
              onPress={() => setLimit((l) => l + PAGE)}
            />
          ) : null}
        </View>
      )}

      <Txt
        style={[
          T.small,
          { color: C.muted, textAlign: "center", lineHeight: 18 },
        ]}
      >
        Gösterim amaçlıdır. Resmî karar için Bakanlık veritabanının güncel hali
        geçerlidir.
        {info.data?.date ? ` Veri tarihi: ${trDate(info.data.date)}.` : ""}{" "}
        Kaynak: BKÜ Veri Tabanı.
      </Txt>
    </Screen>
  );
}

function CrossWarning({ p }) {
  const ok = p.results
    .filter((r) => r.status === "ok")
    .map((r) => locative(r.crop));
  const no = p.results
    .filter((r) => r.status === "not_registered")
    .map((r) => locative(r.crop));
  return (
    <Card color={C.dur} style={st.warn}>
      <TriangleAlert color={C.ink} size={24} />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt
          style={{
            fontFamily: F.xbold,
            fontSize: 13,
            color: C.ink,
            letterSpacing: 0.4,
          }}
        >
          ÇAPRAZ UYARI
        </Txt>
        <Txt
          style={{
            fontFamily: F.bold,
            fontSize: 17,
            lineHeight: 23,
            color: C.ink,
          }}
        >
          {p.active_substance} {joinTr(ok)} uygun, {joinTr(no)} değil. Bu
          çiftçide {ok.length + no.length > 2 ? "hepsi" : "ikisi de"} var.
        </Txt>
      </View>
    </Card>
  );
}

function ResultBadge({ r }) {
  const name = cropLabel(r.crop);
  if (r.status === "not_registered") {
    return (
      <Badge
        label={name}
        color={C.dur}
        icon={(c) => <X color={c} size={14} strokeWidth={3} />}
      />
    );
  }
  if (r.phi_fits === false) {
    return (
      <Badge
        label={`${name} · ${r.missing_days} gün eksik`}
        color={C.bekle}
        icon={(c) => <Hourglass color={c} size={13} strokeWidth={2.6} />}
      />
    );
  }
  const phi =
    r.phi_days === null || r.phi_days === undefined
      ? "süre yazmıyor"
      : `hasada ${r.phi_days} gün`;
  return (
    <Badge
      label={`${name} · ${phi}`}
      color={C.uygula}
      icon={(c) => <Check color={c} size={14} strokeWidth={3} />}
    />
  );
}

function PesticideRow({ p, open, onPress, pest, harvest }) {
  const [allRegs, setAllRegs] = useState(false);
  const ended = Object.entries(p.ended_on || {});
  const mrl = Object.entries(p.mrl_mgkg || {});
  const regs = allRegs ? p.registrations : p.registrations.slice(0, 5);
  return (
    <Card
      style={[
        { gap: 10 },
        open && { borderWidth: 1.5, borderColor: C.accent, padding: 16.5 },
      ]}
    >
      {/* Yalnızca üst kısım düğme: açılan detaydaki düğmeler iç içe <button> olmasın (web) */}
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={p.active_substance}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.85 }]}
      >
        <View style={st.head}>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontFamily: F.bold, fontSize: 17 }}>
              {p.active_substance}
            </Txt>
            {p.trade_names.length ? (
              <Txt style={[T.label, { color: C.muted }]} numberOfLines={1}>
                {p.trade_names.slice(0, 3).join(", ")}
                {p.product_count > 3 ? ` +${p.product_count - 3}` : ""}
              </Txt>
            ) : null}
          </View>
          {p.cross_warning ? <TriangleAlert color={C.dur} size={20} /> : null}
          {open ? (
            <ChevronUp color={C.muted} size={20} />
          ) : (
            <ChevronDown color={C.muted} size={20} />
          )}
        </View>

        <View style={st.wrap}>
          {p.banned ? (
            <Badge
              label="Yasaklı"
              color={C.dur}
              icon={(c) => <Ban color={c} size={14} strokeWidth={2.5} />}
            />
          ) : (
            p.results.map((r) => <ResultBadge key={r.crop} r={r} />)
          )}
        </View>

        {p.border_rejections || p.product_count || ended.length ? (
          <View style={st.meta}>
            {p.border_rejections ? (
              <Txt style={[T.small, { color: C.dur }]}>
                Sınırda {p.border_rejections} biber sevkiyatında çıktı
              </Txt>
            ) : null}
            {p.product_count ? (
              <Txt style={[T.small, { color: C.muted }]}>
                {p.product_count} ruhsatlı ürün
              </Txt>
            ) : null}
            {ended.map(([crop, d]) => (
              <Txt key={crop} style={[T.small, { color: C.bekle }]}>
                {cropLabel(locative(crop))} izni {trDate(d)} tarihinde bitti
              </Txt>
            ))}
          </View>
        ) : null}
      </Pressable>

      {open ? (
        <View style={st.detail}>
          {p.banned ? (
            <Txt style={{ color: C.text, fontFamily: F.medium }}>
              {p.banned_since
                ? `Kullanımı ${trDate(p.banned_since)} tarihinde bitti. `
                : "Yasaklı. "}
              Hiçbir üründe kullanılamaz.
            </Txt>
          ) : regs.length === 0 ? (
            <Txt style={{ color: C.muted }}>
              Bu çiftçinin ürünlerinde ruhsat kaydı yok.
            </Txt>
          ) : (
            regs.map((r, i) => (
              <View key={`${r.crop}-${r.pest}-${i}`} style={st.reg}>
                <Txt style={{ fontFamily: F.bold, width: 66 }}>
                  {cropLabel(r.crop)}
                </Txt>
                <Txt
                  style={[T.small, { flex: 1, color: C.muted }]}
                  numberOfLines={2}
                >
                  {r.pest}
                  {r.dose ? ` · ${r.dose}` : ""}
                </Txt>
                <Txt style={{ fontFamily: F.bold }}>
                  {r.phi_days === null ? "—" : `${r.phi_days} gün`}
                </Txt>
              </View>
            ))
          )}
          {!p.banned && p.registrations.length > 5 ? (
            <Pressable
              onPress={() => setAllRegs((v) => !v)}
              accessibilityRole="button"
              style={st.more}
            >
              <Txt style={[T.label, { color: C.accent }]}>
                {allRegs
                  ? "Daha az göster"
                  : `Hepsini göster (${p.registrations.length})`}
              </Txt>
            </Pressable>
          ) : null}
          {mrl.length ? (
            <Txt style={[T.small, { color: C.muted }]}>
              Kalıntı sınırı (TR):{" "}
              {mrl.map(([c, v]) => `${cropLabel(c)} ${v}`).join(" · ")} mg/kg
            </Txt>
          ) : null}
          {p.other_crops_note &&
          p.results.some(
            (r) => r.crop === "biber" && r.status === "not_registered",
          ) ? (
            <Txt style={[T.small, { color: C.muted }]}>
              Başka sera ürününde ruhsatlı: {p.other_crops_note}. Aynı alet
              kullanılıyor mu, sorun.
            </Txt>
          ) : null}
          {p.results
            .flatMap((r) => r.warnings || [])
            .slice(0, 2)
            .map((w) => (
              <Txt key={w} style={[T.small, { color: C.bekle }]}>
                {w}
              </Txt>
            ))}
          {api.AI_ENABLED
            ? p.results
                .filter((r) => r.status !== "ok" || r.phi_fits === false)
                .map((r) => (
                  <Alternatives
                    key={r.crop}
                    substance={p.active_substance}
                    crop={r.crop}
                    pest={pest}
                    harvest={harvest}
                  />
                ))
            : null}
        </View>
      ) : null}
    </Card>
  );
}

// expo-image-picker web'de base64 vermeyebilir: uri'den okuruz
async function assetBase64(a) {
  const mediaType = a.mimeType || "image/jpeg";
  if (a.base64) return { base64: a.base64, mediaType };
  if (a.uri?.startsWith("data:")) {
    const [head, data] = a.uri.split(",");
    return {
      base64: data,
      mediaType: head.match(/data:([^;]+)/)?.[1] || mediaType,
    };
  }
  const blob = await (await fetch(a.uri)).blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
  return {
    base64: String(dataUrl).split(",")[1],
    mediaType: blob.type || mediaType,
  };
}

function LabelCard({ state, open, onPick, onClose }) {
  const d = state.data;
  return (
    <Card style={{ gap: 12 }}>
      <View style={st.labelHead}>
        <Txt style={[T.h2, { flex: 1 }]}>Etiketten oku</Txt>
        {!state.loading ? (
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Kapat"
            style={st.close}
          >
            <X color={C.muted} size={20} />
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <>
          <Txt style={[T.body, { color: C.muted }]}>
            İlaç şişesinin ön etiketini çekin; ticari ad ve etken madde okunur,
            ruhsat tablodan kontrol edilir.
          </Txt>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pill
              label="Fotoğraf çek"
              icon={(c) => <Camera color={c} size={18} />}
              onPress={() => onPick("camera")}
              style={{ flex: 1 }}
            />
            <Pill
              label="Galeriden seç"
              icon={(c) => <ImageIcon color={c} size={18} />}
              onPress={() => onPick("library")}
              style={{ flex: 1 }}
            />
          </View>
        </>
      ) : null}
      {state.loading ? (
        <Txt style={[T.body, { color: C.muted }]}>Etiket okunuyor…</Txt>
      ) : null}
      {state.error ? (
        <Txt style={[T.label, { color: C.dur }]}>{state.error}</Txt>
      ) : null}
      {d && !d.okunan?.okunabildi ? (
        <Txt style={[T.body, { color: C.bekle }]}>
          Etiket okunamadı. Daha yakından, ışıklı ve net bir fotoğraf deneyin.
        </Txt>
      ) : null}
      {d && d.okunan?.okunabildi ? (
        <View style={{ gap: 8 }}>
          <Txt style={{ lineHeight: 22 }}>
            <Txt style={{ fontFamily: F.bold }}>
              {d.okunan.ticari_ad || "Ticari ad okunamadı"}
            </Txt>
            {d.okunan.etken_maddeler.length
              ? ` · ${d.okunan.etken_maddeler.map((m) => (m.oran ? `${m.ad} ${m.oran}` : m.ad)).join(", ")}`
              : ""}
          </Txt>
          {d.eslesen.length ? (
            d.eslesen.slice(0, 3).map((e) => (
              <View key={e.active_substance} style={st.wrap}>
                <Txt style={[T.label, { color: C.muted }]}>
                  {e.active_substance}:
                </Txt>
                {e.banned ? (
                  <Badge label="Yasaklı" color={C.dur} />
                ) : (
                  e.results.map((r) => (
                    <Badge
                      key={r.crop}
                      label={
                        r.status === "ok"
                          ? `${cropLabel(r.crop)} · ${r.phi_days ?? "—"} gün`
                          : cropLabel(r.crop)
                      }
                      color={r.status === "ok" ? C.uygula : C.dur}
                    />
                  ))
                )}
              </View>
            ))
          ) : (
            <Txt style={[T.body, { color: C.bekle }]}>
              Tabloda eşleşen ilaç bulunamadı. Adı elle arayın.
            </Txt>
          )}
        </View>
      ) : null}
    </Card>
  );
}

function Alternatives({ substance, crop, pest, harvest }) {
  const [state, setState] = useState({
    loading: false,
    data: null,
    error: null,
  });
  const run = async () => {
    setState({ loading: true, data: null, error: null });
    try {
      const data = await api.aiAlternatif({
        substance,
        crop,
        pest: pest || undefined,
        harvest_days: harvest,
      });
      setState({ loading: false, data, error: null });
    } catch (e) {
      setState({ loading: false, data: null, error: e.message });
    }
  };
  const d = state.data;
  return (
    <View style={st.alt}>
      {!d ? (
        <Pressable
          onPress={run}
          accessibilityRole="button"
          disabled={state.loading}
          style={st.more}
        >
          <Txt style={[T.label, { color: C.accent }]}>
            {state.loading
              ? "Seçenekler aranıyor…"
              : `${cropLabel(crop)} için alternatif öner`}
          </Txt>
        </Pressable>
      ) : (
        <View style={{ gap: 8 }}>
          <Txt style={[T.label, { color: C.text }]}>
            {cropLabel(crop)} için seçenekler
            {d.zararlilar?.length ? ` (${d.zararlilar.join(", ")})` : ""}
            {harvest !== undefined ? ` · hasada ${harvest} gün` : ""}
          </Txt>
          {d.adaylar.length ? (
            d.adaylar.map((a) => (
              <View key={a.active_substance} style={st.altRow}>
                <View style={st.wrap}>
                  <Txt style={{ fontFamily: F.bold }}>{a.active_substance}</Txt>
                  <Badge
                    label={
                      a.phi_days === null
                        ? "süre yazmıyor"
                        : `hasada ${a.phi_days} gün`
                    }
                    color={C.uygula}
                  />
                </View>
                {a.gerekce ? (
                  <Txt style={[T.small, { color: C.muted, lineHeight: 18 }]}>
                    {a.gerekce}
                  </Txt>
                ) : null}
                {a.trade_names?.length ? (
                  <Txt style={[T.small, { color: C.muted }]} numberOfLines={1}>
                    {a.trade_names.join(", ")}
                  </Txt>
                ) : null}
              </View>
            ))
          ) : (
            <Txt style={[T.small, { color: C.bekle }]}>
              {d.not || "Uygun seçenek bulunamadı."}
            </Txt>
          )}
          <Txt style={[T.small, { color: C.muted }]}>
            Seçenekler BKÜ tablosundan; gerekçeleri yapay zekâ yazdı.
          </Txt>
        </View>
      )}
      {state.error ? (
        <Txt style={[T.small, { color: C.dur }]}>{state.error}</Txt>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  camBtn: {
    width: 52,
    height: 52,
    borderRadius: R.pill,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  labelHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  close: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  alt: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, gap: 6 },
  altRow: { gap: 3 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  warn: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  meta: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 2 },
  days: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingRight: 10,
  },
  daysInput: {
    width: 56,
    minHeight: 48,
    borderRadius: R.pill,
    backgroundColor: C.row,
    color: C.text,
    fontFamily: F.bold,
    fontSize: 17,
    textAlign: "center",
    outlineStyle: "none",
  },
  detail: {
    backgroundColor: C.row,
    borderRadius: R.inner,
    padding: 12,
    gap: 10,
  },
  reg: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 28 },
  more: { minHeight: 40, justifyContent: "center" },
});
