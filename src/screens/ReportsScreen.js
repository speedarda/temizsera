import React, { useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { Download, Send, CircleCheck } from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as api from '../api';
import useAsync from '../useAsync';
import { C, F, T, R } from '../theme';
import { fmtDate, fmtDateTime } from '../format';
import { Screen, Header, AssistantButton, Card, Pill, Txt, Button, SectionTitle, Loading, ErrorBox, StatCard } from '../components/ui';
import { DECISION } from '../components/TestRow';

const PERIODS = [
  ['week', 'Bu hafta'],
  ['month', 'Bu ay'],
  ['season', 'Sezon'],
];
const PERIOD_LABEL = Object.fromEntries(PERIODS);

export default function ReportsScreen({ nav }) {
  const [period, setPeriod] = useState('week');
  const rep = useAsync(() => api.getReport(period), [period, nav.refreshKey]);
  const border = useAsync(() => api.getBorderStats(), []);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [sendState, setSendState] = useState({}); // { [period]: {busy, sent_at, error} }
  const [msg, setMsg] = useState(null);

  const r = rep.data;
  const send = sendState[period] || {};

  const downloadPdf = async () => {
    if (!r || pdfBusy) return;
    setPdfBusy(true);
    setMsg(null);
    try {
      const html = reportHtml(r, border.data);
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Raporu paylaş' });
        } else {
          setMsg(`PDF oluşturuldu: ${uri}`);
        }
      }
    } catch (e) {
      setMsg(`PDF oluşturulamadı: ${e.message}`);
    } finally {
      setPdfBusy(false);
    }
  };

  const sendToManager = async () => {
    if (send.busy) return;
    setSendState((s) => ({ ...s, [period]: { busy: true } }));
    try {
      const res = await api.sendReport({ period, to: api.REPORT_RECIPIENT.id });
      setSendState((s) => ({ ...s, [period]: { sent_at: res?.sent_at || new Date().toISOString() } }));
    } catch (e) {
      setSendState((s) => ({ ...s, [period]: { error: e.message } }));
    }
  };

  return (
    <Screen>
      <Header title="Raporlar" subtitle="Kalite özeti" right={<AssistantButton onPress={() => nav.push('assistant', { context: { screen: 'Raporlar' } })} />} />

      <View style={st.seg}>
        {PERIODS.map(([k, l]) => (
          <Pill key={k} label={l} selected={period === k} onPress={() => setPeriod(k)} style={{ flex: 1 }} />
        ))}
      </View>

      {rep.error ? (
        <ErrorBox error={rep.error} onRetry={rep.reload} />
      ) : !r ? (
        <Loading />
      ) : (
        <View style={{ gap: 16, opacity: rep.loading ? 0.6 : 1 }}>
          <DecisionCard r={r} />

          <View style={st.stats}>
            <StatCard value={r.farmers} label="Kayıtlı çiftçi" color={C.sand} />
            <StatCard value={r.tests} label="Test" color={C.olive} />
            <StatCard value={r.warnings} label="İlaç uyarısı" color={C.clay} />
          </View>

          <SectionTitle>En çok uyarı veren ilaçlar</SectionTitle>
          <Card style={{ gap: 14 }}>
            {r.top_warned.length === 0 ? (
              <Txt style={{ color: C.muted }}>Bu dönemde uyarı yok.</Txt>
            ) : (
              r.top_warned.map((w, i) => {
                const max = r.top_warned[0].count || 1;
                return (
                  <View key={w.substance} style={{ gap: 6 }}>
                    <View style={st.twHead}>
                      <Txt style={{ fontFamily: F.bold, fontSize: 15 }}>
                        <Txt style={{ color: C.muted, fontFamily: F.bold }}>{i + 1}. </Txt>
                        {w.substance}
                      </Txt>
                      <Txt style={{ fontFamily: F.xbold, fontSize: 17 }}>{w.count}</Txt>
                    </View>
                    <Svg width="100%" height={10}>
                      <Rect x="0" y="0" width="100%" height="10" rx="5" fill={C.row} />
                      <Rect x="0" y="0" width={`${(w.count / max) * 100}%`} height="10" rx="5" fill={C.dur} />
                    </Svg>
                  </View>
                );
              })
            )}
          </Card>

          {border.data ? <BorderCard b={border.data} /> : null}

          {msg ? <Txt style={[T.label, { color: C.muted }]}>{msg}</Txt> : null}

          <Button
            label="PDF indir"
            icon={(c) => <Download color={c} size={20} />}
            onPress={downloadPdf}
            loading={pdfBusy}
          />
          <Button
            variant="secondary"
            label={send.sent_at ? 'Tekrar gönder' : 'Yöneticiye gönder'}
            icon={(c) => <Send color={c} size={20} />}
            onPress={sendToManager}
            loading={send.busy}
          />
          <View style={st.recipient}>
            {send.sent_at ? <CircleCheck color={C.uygula} size={16} /> : null}
            <Txt style={[T.small, { color: send.error ? C.dur : send.sent_at ? C.uygula : C.muted, textAlign: 'center' }]}>
              {send.error
                ? `Gönderilemedi: ${send.error}`
                : send.sent_at
                ? `${PERIOD_LABEL[period]} raporu ${api.REPORT_RECIPIENT.label}'ne gönderildi · ${fmtDateTime(send.sent_at)}`
                : `Alıcı: ${api.REPORT_RECIPIENT.label}`}
            </Txt>
          </View>
        </View>
      )}
    </Screen>
  );
}

function DecisionCard({ r }) {
  const d = r.decisions;
  const decided = d.dur + d.bekle + d.uygula;
  const pending = Math.max(r.tests - decided, 0);
  const total = Math.max(r.tests, 1);
  const segs = [
    ['uygula', d.uygula, C.uygula],
    ['bekle', d.bekle, C.bekle],
    ['dur', d.dur, C.dur],
    ['pending', pending, C.line],
  ];
  let x = 0;
  return (
    <Card style={{ gap: 16 }}>
      <View style={st.twHead}>
        <View>
          <Txt style={[T.label, { color: C.muted }]}>Test kararları</Txt>
          <Txt style={[T.big, { fontSize: 40 }]}>
            {decided}
            <Txt style={{ fontFamily: F.bold, fontSize: 18, color: C.muted }}> / {r.tests}</Txt>
          </Txt>
        </View>
        {pending ? (
          <Txt style={[T.label, { color: C.bekle }]}>{pending} karar bekliyor</Txt>
        ) : null}
      </View>

      <Svg width="100%" height={20}>
        <Rect x="0" y="0" width="100%" height="20" rx="10" fill={C.row} />
        {segs.map(([k, n, color]) => {
          if (!n) return null;
          const w = (n / total) * 100;
          const el = <Rect key={k} x={`${x}%`} y="0" width={`${w}%`} height="20" fill={color} />;
          x += w;
          return el;
        })}
      </Svg>

      <View style={st.legend}>
        {['uygula', 'bekle', 'dur'].map((k) => (
          <View key={k} style={st.legItem}>
            <View style={[st.legDot, { backgroundColor: DECISION[k].color }]} />
            <Txt style={[T.label, { color: C.muted }]}>{DECISION[k].label}</Txt>
            <Txt style={{ fontFamily: F.xbold, fontSize: 18 }}>{d[k]}</Txt>
          </View>
        ))}
      </View>
    </Card>
  );
}

const STATUS_TR = { YASAK: 'yasaklı', IZINSIZ: 'biberde izinsiz', IZINLI: 'biberde ruhsatlı', IZINLI_OLABILIR: 'izinli olabilir' };

function BorderCard({ b }) {
  const max = Math.max(...b.years.map((y) => y.count), 1);
  const H = 120;
  const n = b.years.length;
  const slot = 100 / n;
  return (
    <>
      <SectionTitle>Sınırdan dönen biber sevkiyatları</SectionTitle>
      <Card style={{ gap: 14 }}>
        <View>
          <Txt style={[T.big, { fontSize: 40 }]}>
            {b.latest.wrong}
            <Txt style={{ fontFamily: F.bold, fontSize: 18, color: C.muted }}> / {b.latest.total}</Txt>
          </Txt>
          <Txt style={[T.label, { color: C.muted }]}>
            {b.latest.year} yılında AB sınırından dönen {b.latest.total} biber sevkiyatının {b.latest.wrong} tanesinde biberde izinsiz ya
            da yasaklı madde var ({b.latest.banned} yasaklı, {b.latest.unregistered} izinsiz).
          </Txt>
        </View>
        <Svg width="100%" height={H + 22}>
          {b.years.map((y, i) => {
            const h = (y.count / max) * H;
            const wrong = ((y.banned + y.unregistered) / max) * H;
            const x = `${i * slot + slot * 0.18}%`;
            const w = `${slot * 0.64}%`;
            return (
              <React.Fragment key={y.year}>
                <Rect x={x} y={H - h} width={w} height={h} rx="6" fill={C.row} />
                <Rect x={x} y={H - wrong} width={w} height={wrong} rx="6" fill={C.dur} />
                <SvgText x={`${i * slot + slot / 2}%`} y={H + 16} fill={C.muted} fontSize="11" fontFamily={F.semi} textAnchor="middle">
                  {String(y.year).slice(2)}
                </SvgText>
                <SvgText x={`${i * slot + slot / 2}%`} y={Math.max(H - h - 5, 10)} fill={C.text} fontSize="11" fontFamily={F.bold} textAnchor="middle">
                  {y.count}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
        <View style={st.legend}>
          <View style={st.legItem}>
            <View style={[st.legDot, { backgroundColor: C.dur }]} />
            <Txt style={[T.small, { color: C.muted }]}>İzinsiz ya da yasaklı madde</Txt>
          </View>
          <View style={st.legItem}>
            <View style={[st.legDot, { backgroundColor: C.row }]} />
            <Txt style={[T.small, { color: C.muted }]}>Diğer</Txt>
          </View>
        </View>
        <View style={{ gap: 8 }}>
          {b.top.slice(0, 5).map((t, i) => (
            <View key={t.substance} style={st.twHead}>
              <Txt style={{ fontFamily: F.bold, fontSize: 14, flex: 1 }} numberOfLines={1}>
                <Txt style={{ color: C.muted, fontFamily: F.bold }}>{i + 1}. </Txt>
                {t.substance}
                <Txt style={[T.small, { color: t.status === 'IZINLI' ? C.muted : C.dur }]}>  {STATUS_TR[t.status] || ''}</Txt>
              </Txt>
              <Txt style={{ fontFamily: F.xbold, fontSize: 15 }}>{t.count}</Txt>
            </View>
          ))}
        </View>
        <Txt style={[T.small, { color: C.muted, lineHeight: 17 }]}>
          {b.period} · {b.total} sevkiyat. Kaynak: RASFF (fruit-risk.com, CC-BY-4.0) ve BKÜ. Eşleştirme bizim hesabımızdır; eski yıllar alt sınırdır.
        </Txt>
      </Card>
    </>
  );
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function reportHtml(r, b) {
  const d = r.decisions;
  const rows = r.top_warned
    .map((w, i) => `<tr><td>${i + 1}</td><td>${esc(w.substance)}</td><td class="n">${w.count}</td></tr>`)
    .join('');
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>TemizSera Raporu</title>
<style>
body{font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1A1C19;padding:32px;}
h1{font-size:24px;margin:0 0 4px} .m{color:#666;font-size:13px;margin-bottom:24px}
.g{display:flex;gap:12px;margin-bottom:24px}.k{flex:1;border:1px solid #ddd;border-radius:12px;padding:12px}
.k b{display:block;font-size:28px}.k span{font-size:12px;color:#555}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{border-bottom:1px solid #eee;padding:8px;text-align:left}.n{text-align:right}
h2{font-size:16px;margin:24px 0 8px}.f{margin-top:32px;font-size:11px;color:#888}
</style></head><body>
<h1>TemizSera Raporu</h1>
<div class="m">Dönem: ${esc(PERIOD_LABEL[r.period] || r.period)} · Oluşturma: ${fmtDate(new Date().toISOString())}</div>
<div class="g">
<div class="k"><b>${r.farmers}</b><span>Kayıtlı çiftçi</span></div>
<div class="k"><b>${r.tests}</b><span>Test</span></div>
<div class="k"><b>${r.warnings}</b><span>İlaç uyarısı</span></div>
</div>
<h2>Test kararları</h2>
<table><tr><th>Karar</th><th class="n">Adet</th></tr>
<tr><td>Uygula</td><td class="n">${d.uygula}</td></tr>
<tr><td>Bekle</td><td class="n">${d.bekle}</td></tr>
<tr><td>Dur</td><td class="n">${d.dur}</td></tr>
<tr><td>Karar bekleyen</td><td class="n">${Math.max(r.tests - d.uygula - d.bekle - d.dur, 0)}</td></tr></table>
<h2>En çok uyarı veren ilaçlar</h2>
<table><tr><th>#</th><th>Etken madde</th><th class="n">Uyarı</th></tr>${rows || '<tr><td colspan="3">Uyarı yok</td></tr>'}</table>
${b ? `<h2>Sınırdan dönen biber sevkiyatları (RASFF)</h2>
<p style="font-size:13px">${b.latest.year}: ${b.latest.total} sevkiyatın ${b.latest.wrong} tanesinde biberde izinsiz ya da yasaklı madde (${b.latest.banned} yasaklı, ${b.latest.unregistered} izinsiz).</p>
<table><tr><th>Yıl</th><th class="n">Dönen sevkiyat</th><th class="n">İzinsiz/yasaklı</th></tr>${b.years.map((y) => `<tr><td>${y.year}</td><td class="n">${y.count}</td><td class="n">${y.banned + y.unregistered}</td></tr>`).join('')}</table>
<div class="f">${esc(b.period)} · Kaynak: RASFF (fruit-risk.com, CC-BY-4.0) + BKÜ. Eşleştirme bizim hesabımızdır.</div>` : ''}
<div class="f">Kararlar ziraat mühendisine aittir; sistem yalnızca veriyi gösterir. Gösterim amaçlıdır.</div>
</body></html>`;
}

const st = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 8 },
  stats: { flexDirection: 'row', gap: 10 },
  twHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
  legItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legDot: { width: 10, height: 10, borderRadius: 3 },
  recipient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: -6 },
});
