// Claude çağrıları ve sohbet araçları.
// Ruhsat, hasada kalan süre ve sınır bilgisini karar motoru verir; Claude yalnızca okur, açıklar ve yazar.
import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';
import { katalogKur } from '../src/mock/katalog_kur.mjs';

export const MODEL = 'claude-opus-5-5';
const BETAS = ['server-side-fallback-2026-07-01'];

const TABLO = JSON.parse(readFileSync(new URL('../src/mock/veri/tablo.json', import.meta.url), 'utf8'));
export const K = katalogKur(TABLO);
const CROP_LABEL = { biber: 'Biber', domates: 'Domates', hıyar: 'Hıyar', patlıcan: 'Patlıcan' };
const PEST_KEYS = K.PESTS.map((p) => p.key);

let client = null;
export function getClient() {
  // Parametresiz istemci: ANTHROPIC_API_KEY ya da `ant auth login` profili
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 120_000 });
  return client;
}

export class KullaniciHatasi extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// ── Sistem istemi (sabit: önbelleğe alınır) ──────────────────
const SYSTEM = `Sen TemizSera uygulamasının asistanısın. Market zincirleri ve ihracatçılar adına seralarda çalışan ziraat mühendislerine yardım ediyorsun. Ürünler: ${K.CROPS.join(', ')}.

Kurallar:
- Bir ilacın bir üründe ruhsatlı olup olmadığını, hasada kaç gün gerektiğini ve kalıntı sınırını yalnızca araçlardan gelen sonuca göre söyle. Hafızandan ruhsat bilgisi verme. Araç sonuç vermezse "BKÜ veritabanından kontrol edin" de.
- Ruhsat verisi T.C. Tarım ve Orman Bakanlığı BKÜ Veri Tabanı'ndan, tarihi ${K.VERI_TARIHI}. Gerektiğinde bu tarihi an.
- Kalıntı sınırları Türkiye sınırlarıdır. "AB'ye uygun" gibi ifadeler kullanma.
- Kararı mühendis verir. Öneri yaparken bunu öneri olarak söyle.
- Kısa ve sade Türkçe yaz; çoğu yanıt birkaç cümle ya da kısa bir liste olsun. Emoji kullanma. Başlık ve tablo kullanma.
- Etken madde adlarını küçük harfle yaz (spinosad, formetanate).
- "Parti" kelimesini kullanma; "sevkiyat" de (ör. "sınırdan dönen biber sevkiyatı", "bu sevkiyatı durdurun").
- Araçlardan, araç adlarından ya da "ilk 15" gibi iç ayrıntılardan bahsetme; sonucu doğrudan söyle. Sayıları alanın anlamına göre kullan (ör. çapraz uyarı sayısı için capraz_uyari_sayisi).
- Zararlı anahtarları: ${K.PESTS.map((p) => `${p.key} (${p.label})`).join(', ')}.`;

// ── Araçlar ──────────────────────────────────────────────────
const nullable = (type, extra = {}) => ({ type: [type, 'null'], ...extra });
const TOOLS = [
  {
    name: 'ilac_ara',
    description:
      'Seçilen ürünlerde ilaçları arar ve her ürün için ruhsat durumunu, hasada kalan günü ve uyarıları döndürür. Etken madde ya da ticari adla arama, zararlıya göre süzme ve hasada kalan gün kontrolü yapar.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        crops: { type: 'array', items: { type: 'string', enum: K.CROPS } },
        search: nullable('string'),
        pest: { anyOf: [{ type: 'string', enum: PEST_KEYS }, { type: 'null' }] },
        harvest_days: nullable('integer'),
      },
      required: ['crops', 'search', 'pest', 'harvest_days'],
      additionalProperties: false,
    },
  },
  {
    name: 'ilac_kontrol',
    description:
      'Bir etken maddenin (ya da ticari adın) tek bir üründeki karar motoru sonucunu verir: UYGUN, BEKLE, DUR ya da KONTROL_ET, gerekçesi ve gereken gün.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        substance: { type: 'string' },
        crop: { type: 'string', enum: K.CROPS },
        harvest_days: nullable('integer'),
        pest: nullable('string'),
      },
      required: ['substance', 'crop', 'harvest_days', 'pest'],
      additionalProperties: false,
    },
  },
  {
    name: 'kalinti_siniri',
    description: 'Bir maddenin bir üründeki Türkiye kalıntı sınırını (mg/kg) ve ruhsat durumunu verir. Tabloda yoksa varsayılan 0,01 kullanılır.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: { substance: { type: 'string' }, crop: { type: 'string', enum: K.CROPS } },
      required: ['substance', 'crop'],
      additionalProperties: false,
    },
  },
  {
    name: 'alternatifler',
    description:
      'Bir ilaç bir üründe ruhsatsızsa ya da hasada yetişmiyorsa, aynı zararlıya o üründe ruhsatlı, yasaklı olmayan ve hasada yetişen seçenekleri verir.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        substance: { type: 'string' },
        crop: { type: 'string', enum: K.CROPS },
        pest: nullable('string'),
        harvest_days: nullable('integer'),
      },
      required: ['substance', 'crop', 'pest', 'harvest_days'],
      additionalProperties: false,
    },
  },
];

const sade = (p) => ({
  madde: p.active_substance,
  yasakli: p.banned,
  ...(p.banned_since ? { yasak_tarihi: p.banned_since } : {}),
  sonuclar: p.results.map((r) => ({
    urun: r.crop,
    durum: r.status,
    ...(r.phi_days !== undefined ? { hasada_gun: r.phi_days } : {}),
    ...(r.missing_days ? { eksik_gun: r.missing_days } : {}),
    ...(r.warnings?.length ? { uyari: r.warnings[0] } : {}),
  })),
  ticari_adlar: p.trade_names.slice(0, 3),
  ruhsatli_urun_sayisi: p.product_count,
  sinirdan_donen_biber_sevkiyati: p.border_rejections,
  kalinti_siniri: p.mrl_mgkg,
  capraz_uyari: p.cross_warning,
});

const isInt = (v) => v === null || Number.isInteger(v);
const isStr = (v) => v === null || typeof v === 'string';
const cropOk = (c) => K.CROPS.includes(c);

function aracCalistir(name, input) {
  switch (name) {
    case 'ilac_ara': {
      if (!Array.isArray(input.crops) || !input.crops.every(cropOk) || !isStr(input.search) || !isInt(input.harvest_days))
        throw new KullaniciHatasi('Geçersiz araç girdisi');
      const list = K.listPesticides({
        crops: input.crops,
        search: input.search || undefined,
        pest: input.pest || undefined,
        harvestDays: input.harvest_days ?? undefined,
      });
      const capraz = list.filter((p) => p.cross_warning);
      return {
        bulunan_ilac_sayisi: list.length,
        capraz_uyari_sayisi: capraz.length, // bir üründe ruhsatlı, diğerinde değil
        yasakli_sayisi: list.filter((p) => p.banned).length,
        siralama: 'önce çapraz uyarılılar, sonra sınırda çok çıkanlar, sonra ruhsatlı ürün sayısı çok olanlar',
        ilk_15: list.slice(0, 15).map(sade),
      };
    }
    case 'ilac_kontrol':
      if (typeof input.substance !== 'string' || !cropOk(input.crop) || !isInt(input.harvest_days))
        throw new KullaniciHatasi('Geçersiz araç girdisi');
      return K.ilacKontrol(input.substance, input.crop, { pest: input.pest || undefined, harvestDays: input.harvest_days ?? undefined });
    case 'kalinti_siniri': {
      if (typeof input.substance !== 'string' || !cropOk(input.crop)) throw new KullaniciHatasi('Geçersiz araç girdisi');
      const m = K.findingMeta(input.substance, input.crop, 0);
      return { madde: input.substance, urun: input.crop, sinir_mgkg: m.mrl_mgkg, varsayilan: m.mrl_default, ruhsat: m.status === 'below' ? 'ruhsatlı' : m.status };
    }
    case 'alternatifler':
      if (typeof input.substance !== 'string' || !cropOk(input.crop) || !isInt(input.harvest_days))
        throw new KullaniciHatasi('Geçersiz araç girdisi');
      return K.alternatifler(input.substance, input.crop, { pest: input.pest || undefined, harvestDays: input.harvest_days ?? undefined });
    default:
      throw new KullaniciHatasi(`Bilinmeyen araç: ${name}`);
  }
}

// ── Ortak çağrı ──────────────────────────────────────────────
async function cagir({ messages, effort, tools, format, maxTokens = 16000 }) {
  const res = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    betas: BETAS,
    fallbacks: 'default',
    cache_control: { type: 'ephemeral' },
    system: SYSTEM,
    ...(tools ? { tools } : {}),
    output_config: { effort, ...(format ? { format: { type: 'json_schema', schema: format } } : {}) },
    messages,
  });
  if (res.stop_reason === 'refusal') {
    throw new KullaniciHatasi('Bu isteğe yanıt verilemedi. Soruyu farklı sorabilir misiniz?', 422);
  }
  return res;
}

const metin = (res) =>
  res.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();

async function yapilandirilmis(prompt, schema, { effort = 'low', image } = {}) {
  const content = image ? [image, { type: 'text', text: prompt }] : prompt;
  const res = await cagir({ messages: [{ role: 'user', content }], effort, format: schema, maxTokens: 4000 });
  if (res.stop_reason === 'max_tokens') throw new KullaniciHatasi('Yanıt yarıda kesildi, tekrar deneyin.', 502);
  try {
    return JSON.parse(metin(res));
  } catch {
    throw new KullaniciHatasi('Yanıt okunamadı, tekrar deneyin.', 502);
  }
}

// ── Sohbet ───────────────────────────────────────────────────
function baglamMetni(ctx = {}) {
  const satir = [];
  if (ctx.screen) satir.push(`Kullanıcının açık ekranı: ${ctx.screen}.`);
  if (ctx.farmer) {
    const f = ctx.farmer;
    const urunler = [...new Set((f.parcels || []).map((p) => p.crop))];
    satir.push(`Seçili çiftçi: ${f.name}${f.district ? ', ' + f.district : ''}. Ürünleri: ${urunler.join(', ') || 'bilinmiyor'}.`);
  }
  if (ctx.test) {
    const t = ctx.test;
    satir.push(
      `Açık laboratuvar testi: ${t.crop}, numune ${t.sampled_at || ''}. Bulunanlar: ` +
        (t.findings || []).map((x) => `${x.substance} ${x.value_mgkg} mg/kg (sınır ${x.mrl_mgkg}, durum ${x.status})`).join('; ')
    );
  }
  if (ctx.pesticide) satir.push(`Kullanıcının baktığı ilaç: ${ctx.pesticide}.`);
  return satir.length ? `Bağlam (uygulamadan):\n${satir.join('\n')}` : '';
}

export async function sohbet({ messages, context }) {
  if (!Array.isArray(messages) || !messages.length) throw new KullaniciHatasi('Mesaj yok');
  const temiz = messages
    .slice(-20)
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!temiz.length || temiz[temiz.length - 1].role !== 'user') throw new KullaniciHatasi('Son mesaj kullanıcıdan olmalı');
  while (temiz[0]?.role !== 'user') temiz.shift();

  const conv = [...temiz];
  const ctx = baglamMetni(context);
  if (ctx) conv.push({ role: 'system', content: ctx }); // operatör kanalı: son kullanıcı mesajından sonra

  const kullanilan = [];
  for (let tur = 0; tur < 6; tur++) {
    const res = await cagir({ messages: conv, effort: 'medium', tools: TOOLS });
    if (res.stop_reason === 'max_tokens') return { reply: metin(res) || 'Yanıt çok uzun oldu, soruyu daraltın.', tools_used: kullanilan };
    const araclar = res.content.filter((b) => b.type === 'tool_use');
    if (res.stop_reason !== 'tool_use' || !araclar.length) return { reply: metin(res), tools_used: kullanilan };

    conv.push({ role: 'assistant', content: res.content });
    const sonuclar = araclar.map((b) => {
      kullanilan.push(b.name);
      try {
        return { type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(aracCalistir(b.name, b.input || {})) };
      } catch (e) {
        return { type: 'tool_result', tool_use_id: b.id, content: e.message || 'Araç hatası', is_error: true };
      }
    });
    conv.push({ role: 'user', content: sonuclar });
  }
  return { reply: 'Bu soru için çok fazla adım gerekti. Soruyu daraltmayı deneyin.', tools_used: kullanilan };
}

// ── Test sonucu yorumu ───────────────────────────────────────
const YORUM_SEMA = {
  type: 'object',
  properties: {
    ozet: { type: 'string' },
    maddeler: {
      type: 'array',
      items: {
        type: 'object',
        properties: { ad: { type: 'string' }, yorum: { type: 'string' } },
        required: ['ad', 'yorum'],
        additionalProperties: false,
      },
    },
    oneri: { type: 'string', enum: ['dur', 'bekle', 'uygula'] },
    not_taslagi: { type: 'string' },
  },
  required: ['ozet', 'maddeler', 'oneri', 'not_taslagi'],
  additionalProperties: false,
};

export async function testYorumu({ test }) {
  if (!test || !Array.isArray(test.findings) || !cropOk(test.crop)) throw new KullaniciHatasi('Test bilgisi eksik');
  const gercekler = test.findings.slice(0, 20).map((f) => {
    const m = K.findingMeta(f.substance, test.crop, Number(f.value_mgkg));
    const k = K.ilacKontrol(f.substance, test.crop);
    return {
      madde: f.substance,
      bulunan_mgkg: Number(f.value_mgkg),
      sinir_mgkg: m.mrl_mgkg,
      sinir_varsayilan: m.mrl_default,
      durum: m.status, // below | above | not_registered | banned
      oran_yuzde: Math.round((Number(f.value_mgkg) / m.mrl_mgkg) * 100),
      motor: k.gerekce,
    };
  });
  const prompt = `Laboratuvar sonucu: ${test.crop}, numune tarihi ${test.sampled_at || 'bilinmiyor'}.
Karar motorunun hesapladığı gerçekler (bunlara bağlı kal, değiştirme):
${JSON.stringify(gercekler, null, 1)}

Mühendis için kısa bir yorum yaz:
- ozet: iki cümleyi geçmeyen genel durum.
- maddeler: her madde için bir cümle (sınırın kaçta kaçı, ruhsat durumu, ne anlama geliyor).
- oneri: yasaklı ya da bu üründe ruhsatsız madde varsa "dur"; sınır üstü madde varsa "bekle"; hepsi sınır altı ve ruhsatlıysa "uygula".
- not_taslagi: mühendisin karar notuna yazabileceği bir iki cümle, sade ve resmî olmayan dille.`;
  return yapilandirilmis(prompt, YORUM_SEMA, { effort: 'low' });
}

// ── Etiket fotoğrafı ─────────────────────────────────────────
const ETIKET_SEMA = {
  type: 'object',
  properties: {
    okunabildi: { type: 'boolean' },
    ticari_ad: { type: ['string', 'null'] },
    etken_maddeler: {
      type: 'array',
      items: {
        type: 'object',
        properties: { ad: { type: 'string' }, oran: { type: ['string', 'null'] } },
        required: ['ad', 'oran'],
        additionalProperties: false,
      },
    },
  },
  required: ['okunabildi', 'ticari_ad', 'etken_maddeler'],
  additionalProperties: false,
};
const MEDIA = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export async function etiketOku({ image_base64, media_type, crops }) {
  if (typeof image_base64 !== 'string' || image_base64.length < 100) throw new KullaniciHatasi('Görüntü yok');
  const mt = MEDIA.includes(media_type) ? media_type : 'image/jpeg';
  const cs = (Array.isArray(crops) ? crops : []).filter(cropOk);
  const okunan = await yapilandirilmis(
    'Bu bir tarım ilacı etiketi ya da şişesi fotoğrafı. Üzerindeki ticari adı ve etken madde(ler)i, oranlarıyla birlikte, yazıldığı gibi oku. Etken madde adlarını Latin harfli uluslararası adıyla yaz (ör. Spinosad). Okuyamıyorsan okunabildi=false yap ve tahmin etme.',
    ETIKET_SEMA,
    { effort: 'low', image: { type: 'image', source: { type: 'base64', media_type: mt, data: image_base64 } } }
  );
  if (!okunan.okunabildi) return { okunan, eslesen: [], arama: '' };

  const crs = cs.length ? cs : ['biber'];
  let arama = okunan.ticari_ad || '';
  let eslesen = arama ? K.listPesticides({ crops: crs, search: arama }) : [];
  if (!eslesen.length) {
    for (const m of okunan.etken_maddeler) {
      const l = K.listPesticides({ crops: crs, search: m.ad });
      if (l.length) {
        eslesen = l;
        arama = m.ad;
        break;
      }
    }
  }
  return {
    okunan,
    arama,
    eslesen: eslesen.slice(0, 5).map((p) => ({
      active_substance: p.active_substance,
      banned: p.banned,
      results: p.results.map((r) => ({ crop: r.crop, status: r.status, phi_days: r.phi_days ?? null })),
    })),
  };
}

// ── Alternatif öneri ─────────────────────────────────────────
const GEREKCE_SEMA = {
  type: 'object',
  properties: {
    gerekceler: {
      type: 'array',
      items: {
        type: 'object',
        properties: { madde: { type: 'string' }, gerekce: { type: 'string' } },
        required: ['madde', 'gerekce'],
        additionalProperties: false,
      },
    },
  },
  required: ['gerekceler'],
  additionalProperties: false,
};

export async function alternatifOner({ substance, crop, pest, harvest_days }) {
  if (typeof substance !== 'string' || !cropOk(crop)) throw new KullaniciHatasi('Madde ve ürün gerekli');
  const hd = Number.isInteger(harvest_days) ? harvest_days : undefined;
  const a = K.alternatifler(substance, crop, { pest: pest || undefined, harvestDays: hd });
  if (!a.adaylar.length) return { zararlilar: a.zararlilar || [], adaylar: [], not: a.not || 'Uygun seçenek bulunamadı.' };
  let gerekce = {};
  try {
    const r = await yapilandirilmis(
      `${CROP_LABEL[crop]} ürününde ${substance} yerine düşünülebilecek, karar motorunun bulduğu seçenekler (zararlı: ${a.zararlilar.join(', ')}${hd !== undefined ? `, hasada ${hd} gün var` : ''}):
${JSON.stringify(a.adaylar)}
Her seçenek için mühendise tek kısa cümlelik gerekçe yaz (hasada kalan gün, kaç ruhsatlı ürünü olduğu, sınırda çıkıp çıkmadığı gibi verilerden). Yeni bilgi uydurma.`,
      GEREKCE_SEMA,
      { effort: 'low' }
    );
    gerekce = Object.fromEntries(r.gerekceler.map((g) => [g.madde.toLowerCase(), g.gerekce]));
  } catch {
    // Claude'a ulaşılamazsa adaylar gerekçesiz döner
  }
  return {
    zararlilar: a.zararlilar,
    adaylar: a.adaylar.map((x) => ({ ...x, gerekce: gerekce[x.active_substance.toLowerCase()] || null })),
  };
}

export function hataMesaji(e) {
  if (e instanceof KullaniciHatasi) return { status: e.status, error: e.message };
  if (e instanceof Anthropic.AuthenticationError)
    return { status: 500, error: 'Claude API anahtarı geçersiz ya da tanımlı değil (server/.env).' };
  if (e instanceof Anthropic.PermissionDeniedError) return { status: 500, error: 'API anahtarının bu modele erişimi yok.' };
  if (e instanceof Anthropic.RateLimitError) return { status: 429, error: 'Claude şu an yoğun. Biraz sonra tekrar deneyin.' };
  if (e instanceof Anthropic.BadRequestError) return { status: 500, error: `Claude isteği reddetti: ${e.message}` };
  if (e instanceof Anthropic.APIConnectionError) return { status: 502, error: 'Claude API’ye bağlanılamadı. İnternet bağlantısını kontrol edin.' };
  if (e instanceof Anthropic.APIError) return { status: 502, error: `Claude API hatası (${e.status ?? '?'}).` };
  if (e && /api key|apiKey|authentication/i.test(String(e.message)))
    return { status: 500, error: 'Claude API anahtarı tanımlı değil (server/.env içine ANTHROPIC_API_KEY yazın).' };
  return { status: 500, error: 'Sunucu hatası.' };
}
