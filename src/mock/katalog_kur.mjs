// İlaç kataloğu ve ürün bazlı kontrol: saf mantık, tablo dışarıdan verilir.
// Hem uygulamanın mock backend'i (katalog.js) hem yapay zekâ sunucusu (server/) bunu kullanır.
import { hazirla, kararVer, bilesenler, norm, tuzsuz, pestisitCoz, ANA_ZARARLILAR, SONUC } from './motor/karar_motoru.mjs';

export function katalogKur(TABLO) {

  const CROPS = Object.keys(TABLO.urunler); // ['biber','domates','hıyar','patlıcan'] (veri varsa)
  const VERI_TARIHI = TABLO.indirmeTarihi;
  const PESTS = ANA_ZARARLILAR.map((z) => ({ key: norm(z.anahtar[0]), label: z.etiket, anahtar: z.anahtar }));

  const H = Object.fromEntries(CROPS.map((c) => [c, hazirla(TABLO, c)]));
  const urunAnahtari = (u) => norm(String(u || '').replace(/\((İMAL|İTHAL|IMAL|ITHAL)\)/gi, ''));
  const temizUrun = (u) => String(u || '').replace(/\s*\((İMAL|İTHAL|IMAL|ITHAL)\)/gi, '').trim();

  const parseMrl = (s) => {
    const n = parseFloat(String(s || '').replace('*', '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };

  // ── Katalog: etken madde anahtarı → bilgi ─────────────────────
  const KAT = new Map();
  // Görünen ad: tek kelimelik kimyasal adlar küçük harf (spinosad, formetanate); Latince iki kelimeliler olduğu gibi
  const gorunenAd = (ad) => (/\s/.test(ad.trim()) ? ad.trim() : ad.trim().toLocaleLowerCase('en'));
  const giris = (key, ad) => {
    if (!KAT.has(key)) KAT.set(key, { key, ad: gorunenAd(ad), urunler: new Map(), kayit: {} });
    return KAT.get(key);
  };
  for (const crop of CROPS) {
    for (const r of TABLO.urunler[crop].ruhsatliKayitlar) {
      for (const b of bilesenler(r.etkenMadde)) {
        const e = giris(b.anahtar, H[crop].adlar.get(b.anahtar) || b.ad);
        if (r.urun) e.urunler.set(urunAnahtari(r.urun), temizUrun(r.urun));
        (e.kayit[crop] ||= []).push(r);
      }
    }
  }
  const anahtar = (ad) => tuzsuz(norm(ad));
  const SINIR = new Map(TABLO.sinirdaCikanMaddeler.map((s) => [anahtar(s.ad), s]));
  for (const s of TABLO.sinirdaCikanMaddeler) giris(anahtar(s.ad), s.ad);
  const YASAK = new Map();
  for (const y of TABLO.yasakliMaddeler) {
    const key = anahtar(y.ad.replace(/\([^)]*\)/g, ' '));
    YASAK.set(key, y);
    if (!KAT.has(key)) giris(key, y.ad).sadeceYasak = true;
  }

  const bugun = () => new Date().toISOString().slice(0, 10);

  /** Bir etken maddenin bir üründeki durumu → CropCheck.results[] öğesi */
  function urunSonucu(e, crop, { pest, harvestDays }) {
    const k = kararVer(H[crop], {
      pestisit: e.ad,
      zararli: pest ? PESTS.find((p) => p.key === pest)?.anahtar : null,
      hasadaKalanGun: Number.isFinite(harvestDays) ? harvestDays : null,
      atildiMi: false,
      bugun: bugun(),
      secenekYok: true,
    });
    const base = { crop };
    if (k.sebepKodu === 'YASAKLI') return { ...base, status: 'banned', reason: k.gerekce };
    if (k.sonuc === SONUC.DUR || ['RUHSAT_BELIRSIZ', 'AD_BULUNAMADI'].includes(k.sebepKodu)) {
      return { ...base, status: 'not_registered', reason: k.gerekce };
    }
    const r = { ...base, status: 'ok', phi_days: k.gerekliGun ?? null, reason: k.gerekce };
    if (k.sonuc === SONUC.UYGUN) Object.assign(r, { phi_fits: true, missing_days: 0 });
    if (k.sonuc === SONUC.BEKLE) Object.assign(r, { phi_fits: false, missing_days: k.eksikGun });
    if (k.uyarilar?.length) r.warnings = k.uyarilar;
    return r;
  }

  function kayitOzeti(e) {
    // Ürün + zararlı bazında: en uzun bekleme süresi, dozlar, ürün sayısı
    const out = [];
    for (const [crop, list] of Object.entries(e.kayit)) {
      const m = new Map();
      for (const r of list) {
        const g = m.get(r.zararli) || { crop, pest: r.zararli, phi_days: null, doses: new Set(), products: new Set() };
        if (typeof r.hasadaKalanGun === 'number') g.phi_days = Math.max(g.phi_days ?? 0, r.hasadaKalanGun);
        if (r.doz) g.doses.add(r.doz);
        if (r.urun) g.products.add(urunAnahtari(r.urun));
        m.set(r.zararli, g);
      }
      for (const g of m.values()) {
        out.push({ crop, pest: g.pest, phi_days: g.phi_days, dose: [...g.doses].slice(0, 2).join(' · '), product_count: g.products.size });
      }
    }
    return out.sort((a, b) => CROPS.indexOf(a.crop) - CROPS.indexOf(b.crop) || b.product_count - a.product_count);
  }

  function mrlFor(e) {
    const out = {};
    for (const crop of CROPS) {
      const s = H[crop].kalinti.get(e.key) || (crop === 'biber' && SINIR.get(e.key)?.kalintiSiniri) || '';
      if (s) out[crop] = s;
    }
    return out;
  }

  function pestUyar(e, pest) {
    const p = PESTS.find((x) => x.key === pest);
    if (!p) return true;
    return Object.values(e.kayit).some((list) => list.some((r) => p.anahtar.some((a) => norm(r.zararli).includes(norm(a)))));
  }

  function searchKeys(q) {
    const g = norm(q);
    if (!g) return null;
    const keys = new Set();
    for (const crop of CROPS) for (const m of pestisitCoz(H[crop], q)) if (!m.bulunamadi) keys.add(m.anahtar);
    for (const e of KAT.values()) {
      if (norm(e.ad).includes(g) || [...e.urunler.keys()].some((u) => u.includes(g))) keys.add(e.key);
    }
    return keys;
  }

  const kind = (p) => (p.banned ? 'banned' : p.results.every((r) => r.status === 'ok') ? 'ok' : 'warn');

  /**
   * GET /pesticides — her ilaç: Pesticide alanları + results[] + cross_warning (+ ek alanlar)
   * crops: çiftçinin ürünleri (çiftçi yoksa biber)
   */
  function listPesticides({ crops, pest, search, harvestDays, status }) {
    const cs = (crops && crops.length ? crops : ['biber']).filter((c) => H[c]);
    const keys = searchKeys(search);
    const out = [];
    for (const e of KAT.values()) {
      if (keys && !keys.has(e.key)) continue;
      const sinir = SINIR.get(e.key);
      const results = cs.map((c) => urunSonucu(e, c, { pest, harvestDays }));
      const banned = results.some((r) => r.status === 'banned');
      const registeredSomewhere = results.some((r) => r.status === 'ok');
      // Geçmişte yasaklanmış, sınırda da çıkmamış eski maddeler yalnızca aramada ya da "Yasaklı" filtresinde
      if (!keys && e.sadeceYasak && !sinir && status !== 'banned') continue;
      // Zararlı seçiliyse: o zararlı için kaydı olanlar + sınırda çıkan yasaklı/ruhsatsızlar
      if (pest && !keys) {
        const relevant = (registeredSomewhere && pestUyar(e, pest)) || (!registeredSomewhere && sinir);
        if (!relevant) continue;
      }
      if (!keys && !registeredSomewhere && !banned && !sinir) continue; // bu üründe hiçbir ilgisi yok
      const y = YASAK.get(e.key);
      const p = {
        id: e.key,
        active_substance: e.ad,
        trade_names: [...e.urunler.values()].slice(0, 8),
        banned,
        ...(banned && y?.kullanimBitis ? { banned_since: y.kullanimBitis } : {}),
        registrations: kayitOzeti(e).filter((r) => cs.includes(r.crop)),
        // ek alanlar
        product_count: e.urunler.size,
        border_rejections: sinir?.sinirdanDonenParti || 0,
        mrl_mgkg: mrlFor(e),
        ended_on: Object.fromEntries(cs.map((c) => [c, H[c].biten.get(e.key)?.bitis]).filter(([, v]) => v)),
        other_crops_note: sinir?.baskaSeraUrunundeRuhsat || '',
        results,
        cross_warning: !banned && registeredSomewhere && results.some((r) => r.status === 'not_registered'),
      };
      if (status && status !== 'all' && kind(p) !== status) continue;
      out.push(p);
    }
    const rank = (p) => (p.cross_warning ? 0 : p.banned || p.results.some((r) => r.status !== 'ok') ? 1 : 2);
    return out.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        b.border_rejections - a.border_rejections ||
        b.product_count - a.product_count ||
        a.active_substance.localeCompare(b.active_substance, 'tr')
    );
  }

  /** Test bulgusu için: ürün bazında yasal sınır ve durum (gerçek tablodan) */
  function findingMeta(substance, crop, value) {
    const h = H[crop];
    const key = anahtar(substance);
    const e = KAT.get(key) || { key, ad: substance, kayit: {} };
    const r = h ? urunSonucu(e, crop, {}) : { status: 'ok' };
    const raw = h?.kalinti.get(key) || '';
    const mrl = parseMrl(raw);
    const mrl_mgkg = mrl ?? 0.01;
    let status;
    if (r.status === 'banned') status = 'banned';
    else if (r.status === 'not_registered') status = 'not_registered';
    else status = value > mrl_mgkg ? 'above' : 'below';
    return { mrl_mgkg, mrl_default: mrl === null, status };
  }

  const veriBilgisi = () => ({
    date: VERI_TARIHI,
    crops: CROPS,
    counts: Object.fromEntries(CROPS.map((c) => [c, TABLO.urunler[c].ruhsatliKayitlar.length])),
  });

  const bugunIso = bugun;

  /** Ticari adı ya da yazılan adı etken madde(ler)e çevirir. */
  function cozAd(metin) {
    const keys = searchKeys(metin);
    if (!keys) return [];
    return [...keys].map((k) => KAT.get(k)).filter(Boolean).map((e) => e.ad);
  }

  /** Bir maddenin bir üründeki tam karar motoru sonucu (sohbet aracı için). */
  function ilacKontrol(substance, crop, { pest, harvestDays } = {}) {
    if (!H[crop]) return { hata: `Bu ürün için tablo yok: ${crop}` };
    const p = pest ? PESTS.find((x) => x.key === norm(pest) || norm(x.label) === norm(pest)) : null;
    const k = kararVer(H[crop], {
      pestisit: substance,
      zararli: p ? p.anahtar : null,
      hasadaKalanGun: Number.isFinite(harvestDays) ? harvestDays : null,
      atildiMi: false,
      bugun: bugunIso(),
      secenekYok: true,
    });
    return {
      madde: k.pestisit,
      urun: crop,
      sonuc: k.sonuc,
      sebep: k.sebepKodu,
      gerekce: k.gerekce,
      hasada_gereken_gun: k.gerekliGun ?? null,
      eksik_gun: k.eksikGun ?? null,
      uyarilar: k.uyarilar || [],
    };
  }

  const zararliEslesir = (zararli, anahtarlar) => anahtarlar.some((a) => norm(zararli).includes(norm(a)));

  /**
   * Aynı zararlıya o üründe ruhsatlı, yasaklı olmayan ve hasada yetişen seçenekler.
   * pest: PESTS anahtarı ya da etiketi. Verilmezse maddenin ruhsat kayıtlarındaki zararlılar kullanılır.
   */
  function alternatifler(substance, crop, { pest, harvestDays, limit = 5 } = {}) {
    if (!H[crop]) return { hata: `Bu ürün için tablo yok: ${crop}`, adaylar: [] };
    const kaynak = KAT.get(anahtar(substance)) || [...KAT.values()].find((e) => cozAd(substance).includes(e.ad));
    let anahtarlar = [];
    let zararlilar = [];
    const p = pest ? PESTS.find((x) => x.key === norm(pest) || norm(x.label) === norm(pest)) : null;
    if (p) {
      anahtarlar = p.anahtar;
      zararlilar = [p.label];
    } else if (kaynak) {
      const adlar = new Set(Object.values(kaynak.kayit).flat().map((r) => r.zararli));
      const gruplar = PESTS.filter((g) => [...adlar].some((z) => zararliEslesir(z, g.anahtar)));
      if (gruplar.length) {
        anahtarlar = gruplar.flatMap((g) => g.anahtar);
        zararlilar = gruplar.map((g) => g.label);
      } else {
        anahtarlar = [...adlar];
        zararlilar = [...adlar];
      }
    }
    if (!anahtarlar.length) return { zararlilar: [], adaylar: [], not: 'Zararlı belirlenemedi; zararlıyı belirtin.' };
    const adaylar = [];
    for (const e of KAT.values()) {
      if (kaynak && e.key === kaynak.key) continue;
      const list = (e.kayit[crop] || []).filter((r) => zararliEslesir(r.zararli, anahtarlar));
      if (!list.length) continue;
      if (urunSonucu(e, crop, {}).status !== 'ok') continue; // yasaklı ya da bu üründe ruhsatsız
      const gunler = list.map((r) => r.hasadaKalanGun).filter((g) => typeof g === 'number');
      const phi = gunler.length ? Math.max(...gunler) : null;
      if (Number.isFinite(harvestDays) && (phi === null || phi > harvestDays)) continue;
      const urunler = new Set(list.map((r) => urunAnahtari(r.urun)));
      adaylar.push({
        active_substance: e.ad,
        phi_days: phi,
        product_count: urunler.size,
        border_rejections: SINIR.get(e.key)?.sinirdanDonenParti || 0,
        trade_names: [...new Set(list.map((r) => temizUrun(r.urun)))].slice(0, 3),
        pests: [...new Set(list.map((r) => r.zararli))].slice(0, 3),
      });
    }
    adaylar.sort((a, b) => a.border_rejections - b.border_rejections || b.product_count - a.product_count);
    return { zararlilar, adaylar: adaylar.slice(0, limit) };
  }

  return { CROPS, VERI_TARIHI, PESTS, listPesticides, findingMeta, veriBilgisi, cozAd, ilacKontrol, alternatifler };
}
