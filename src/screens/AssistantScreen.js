import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator } from 'react-native';
import { ArrowUp } from 'lucide-react-native';
import * as api from '../api';
import * as store from '../aiStore';
import { C, F, T, R, TOUCH, TABBAR_SPACE } from '../theme';
import { cropLabel, cropAreas } from '../format';
import { Header, Txt, Pill, Empty } from '../components/ui';

// Yanıttaki **kalın** işaretlerini gerçek kalın yazıya çevirir (başka biçimlendirme yok)
function RichText({ text, style }) {
  const parts = String(text).split(/\*\*(.+?)\*\*/g);
  return (
    <Txt style={style} selectable>
      {parts.map((p, i) =>
        i % 2 ? (
          <Txt key={i} style={{ fontFamily: F.bold, color: C.text }}>
            {p}
          </Txt>
        ) : (
          p.replace(/^#+\s*/gm, '')
        )
      )}
    </Txt>
  );
}

function contextLine(ctx = {}) {
  if (ctx.test) return `${cropLabel(ctx.test.crop)} testi · ${ctx.test.farmer_name || ''}`.replace(/ · $/, '');
  if (ctx.farmer) {
    const crops = cropAreas(ctx.farmer.parcels || []).map((c) => cropLabel(c.crop));
    return `${ctx.farmer.name}${crops.length ? ' · ' + crops.join(', ') : ''}`;
  }
  if (ctx.pesticide) return `İlaç: ${ctx.pesticide}`;
  return 'Genel soru';
}

function suggestions(ctx = {}) {
  if (ctx.test) {
    return ['Bu sonuçla sevkiyat yapılabilir mi?', 'Sınır üstü madde için ne yapmalıyım?', 'Çiftçiye nasıl anlatayım?'];
  }
  if (ctx.pesticide) {
    return [`${ctx.pesticide} hangi ürünlerde ruhsatlı?`, `${ctx.pesticide} yerine ne kullanılabilir?`, `${ctx.pesticide} için kalıntı sınırı ne?`];
  }
  if (ctx.farmer) {
    const crops = cropAreas(ctx.farmer.parcels || []).map((c) => cropLabel(c.crop));
    const first = crops[0] || 'Biber';
    return [
      `${first} için trips var, hasada 5 gün kaldı. Ne kullanılabilir?`,
      crops.length > 1 ? 'Bu çiftçinin ürünlerinde karışabilecek ilaçlar hangileri?' : `${first} için külleme ilaçları`,
      'Formetanate bu çiftçi için sorun olur mu?',
    ];
  }
  return ['Biberde trips için hasada 5 gün kala ne kullanabilirim?', 'Chlorpyrifos-methyl hâlâ yasak mı?', 'Domateste külleme için ruhsatlı ilaçlar'];
}

export default function AssistantScreen({ nav, params }) {
  const ctx = params?.context || {};
  const [messages, setMessages] = useState(store.getMessages());
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => store.subscribe(setMessages), []);
  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages, busy]);

  const send = async (q) => {
    const question = (q ?? text).trim();
    if (!question || busy) return;
    setText('');
    const next = [...store.getMessages(), { role: 'user', content: question }];
    store.setMessages(next);
    setBusy(true);
    try {
      const history = next.filter((m) => m.role === 'user' || m.role === 'assistant');
      const apiCtx = {
        screen: ctx.screen,
        ...(ctx.farmer ? { farmer: { name: ctx.farmer.name, district: ctx.farmer.district, parcels: ctx.farmer.parcels } } : {}),
        ...(ctx.test ? { test: ctx.test } : {}),
        ...(ctx.pesticide ? { pesticide: ctx.pesticide } : {}),
      };
      const r = await api.aiChat(history, apiCtx);
      store.setMessages((m) => [...m, { role: 'assistant', content: r.reply || 'Yanıt boş geldi.' }]);
    } catch (e) {
      store.setMessages((m) => [...m, { role: 'error', content: e.message || 'Bir hata oldu.' }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={st.wrap}>
      <View style={st.head}>
        <Header
          title="Asistan"
          subtitle={contextLine(ctx)}
          onBack={nav.back}
          right={
            messages.length ? (
              <Pressable onPress={store.reset} accessibilityRole="button" style={st.newBtn} hitSlop={4}>
                <Txt style={[T.label, { color: C.accent }]}>Yeni sohbet</Txt>
              </Pressable>
            ) : null
          }
        />
      </View>

      {!api.AI_ENABLED ? (
        <Empty
          title="Asistan kapalı"
          text="Yapay zekâ sunucusunun adresi tanımlı değil. Bilgisayarda npm run ai çalıştırıp EXPO_PUBLIC_AI_URL ayarlayın."
        />
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={st.list}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {messages.length === 0 ? (
              <View style={{ gap: 12 }}>
                <Txt style={[T.body, { color: C.muted, lineHeight: 22 }]}>
                  İlaç, ruhsat, hasada kalan gün ya da test sonucu hakkında sorun. Ruhsat bilgisini BKÜ verisinden okur.
                </Txt>
                <View style={{ gap: 8 }}>
                  {suggestions(ctx).map((s) => (
                    <Pill key={s} label={s} onPress={() => send(s)} style={st.sugg} />
                  ))}
                </View>
              </View>
            ) : (
              messages.map((m, i) => (
                <View
                  key={i}
                  style={[st.bubble, m.role === 'user' ? st.user : m.role === 'error' ? st.err : st.bot]}
                >
                  {m.role === 'assistant' ? (
                    <RichText text={m.content} style={st.msg} />
                  ) : (
                    <Txt style={[st.msg, m.role === 'error' && { color: C.ink }]} selectable>
                      {m.content}
                    </Txt>
                  )}
                </View>
              ))
            )}
            {busy ? (
              <View style={[st.bubble, st.bot, st.typing]}>
                <ActivityIndicator color={C.muted} size="small" />
                <Txt style={[T.label, { color: C.muted }]}>Yazıyor…</Txt>
              </View>
            ) : null}
          </ScrollView>

          <View style={st.inputRow}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Sorunuzu yazın"
              placeholderTextColor={C.muted}
              style={st.input}
              multiline
              maxLength={1000}
              onSubmitEditing={() => send()}
              blurOnSubmit
              returnKeyType="send"
              accessibilityLabel="Asistana soru"
            />
            <Pressable
              onPress={() => send()}
              disabled={busy || !text.trim()}
              accessibilityRole="button"
              accessibilityLabel="Gönder"
              style={({ pressed }) => [st.send, (busy || !text.trim()) && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}
            >
              <ArrowUp color={C.ink} size={22} strokeWidth={2.6} />
            </Pressable>
          </View>
          <Txt style={st.foot}>Yapay zekâ yanıtıdır. Ruhsat bilgisi BKÜ verisinden gelir; kararı siz verirsiniz.</Txt>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, paddingBottom: TABBAR_SPACE - 28 },
  head: { paddingHorizontal: 20, paddingTop: 8 },
  newBtn: { minHeight: TOUCH, justifyContent: 'center', paddingHorizontal: 6 },
  list: { paddingHorizontal: 20, paddingVertical: 12, gap: 10 },
  sugg: { justifyContent: 'flex-start', paddingVertical: 10, height: undefined },
  bubble: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, maxWidth: '88%' },
  user: { backgroundColor: C.row, alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  bot: { backgroundColor: C.card, alignSelf: 'flex-start', borderBottomLeftRadius: 6 },
  err: { backgroundColor: C.dur, alignSelf: 'flex-start' },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  msg: { fontFamily: F.medium, fontSize: 15, lineHeight: 22, color: C.text },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 20, paddingTop: 8 },
  input: {
    flex: 1,
    minHeight: 52,
    maxHeight: 120,
    backgroundColor: C.card,
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 15,
    color: C.text,
    fontFamily: F.medium,
    fontSize: 16,
    outlineStyle: 'none',
  },
  send: { width: 52, height: 52, borderRadius: R.pill, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  foot: { ...T.small, color: C.muted, textAlign: 'center', paddingHorizontal: 24, paddingTop: 8 },
});
