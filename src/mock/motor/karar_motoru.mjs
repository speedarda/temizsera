// Karar motoru. Sonucu bu dosya verir; yapay zekâ vermez.
// Girdi: src/mock/veri/tablo.json (Bakanlık BKÜ Veri Tabanı + RASFF sevkiyat sayıları).
// Dosya okumaz, ağ çağrısı yapmaz. Tarayıcıda da Node'da da çalışır.
// Önceki sürüm yalnızca biber içindi; şimdi ürün parametreli: hazirla(tablo, 'domates').
// Bu dosya mock backend'in parçasıdır; gerçek backend aynı kuralları sunucuda uygular.

export const SONUC = {
  DUR: 'DUR',               // yasaklı ya da biberde ruhsatı yok; pestisit henüz atılmadı
  GEC_KALDIK: 'GEC_KALDIK', // yasaklı ya da ruhsatsız pestisit atılmış; önce test et
  BEKLE: 'BEKLE',           // ruhsatlı ama hasada kalan gün yetmiyor
  UYGUN: 'UYGUN',           // ruhsatlı ve gün yetiyor
  KONTROL_ET: 'KONTROL_ET', // tablo karar veremiyor (ad bulunamadı, gün bilgisi yok)
};

// Düğmeler için ana zararlı grupları. "anahtar" zararlı adının içinde aranır.
export const ANA_ZARARLILAR = [
  { etiket: 'Trips', anahtar: ['trips'] },
  { etiket: 'Kırmızıörümcek', anahtar: ['kirmiziorumce'] },
  { etiket: 'Külleme', anahtar: ['kulleme'] },
  { etiket: 'Kurşuni küf', anahtar: ['kursunikuf'] },
  { etiket: 'Beyazsinek', anahtar: ['beyazsine'] },
  { etiket: 'Yaprakkurdu', anahtar: ['yaprakkurdu'] },
  { etiket: 'Yeşilkurt', anahtar: ['yesilkurt'] },
  { etiket: 'Nematod', anahtar: ['nematod'] },
  { etiket: 'Yaprakbiti', anahtar: ['yaprakbiti'] },
  { etiket: 'Kök çürüklüğü', anahtar: ['cokerten', 'kokcuruklugu', 'topragkokenli', 'toprakkokenli'] },
];

// Yazım farklarını siler: büyük-küçük harf, Türkçe harf, tire, boşluk.
// "Chlorpyrifos methyl" ve "chlorpyrifos-methyl" aynı anahtarı verir.
export function norm(s) {
  return String(s ?? '')
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

// Tuz biçimi eki: "Formetanate hydrochloride" ve "formetanate" aynı etken madde sayılır.
// (Domates kaydında tuz adı yazıyor, sınır listesinde yazmıyor.) Sadece bu iki ek; liste veriye bakılarak seçildi.
const TUZ_EKI = /(hydrochloride|hidroklorur|benzoate)$/;
export function tuzsuz(anahtar) {
  const b = String(anahtar).replace(TUZ_EKI, '');
  return b.length >= 4 ? b : anahtar;
}

// "Chlorpyrifos (Chlorpyrifos ethyl)" -> ["chlorpyrifos", "chlorpyrifosethyl"]
function adAnahtarlari(ad) {
  const s = String(ad ?? '');
  const out = new Set([norm(s)]);
  const dis = s.replace(/\([^)]*\)/g, ' ');
  if (norm(dis)) out.add(norm(dis));
  for (const m of s.matchAll(/\(([^)]*)\)/g)) if (norm(m[1])) out.add(norm(m[1]));
  for (const k of [...out]) out.add(tuzsuz(k));
  return [...out];
}

// "24 g/l Spinosad + 1,8 g/l Abamectin" -> [{ad:"Spinosad",anahtar:"spinosad"}, {ad:"Abamectin",...}]
export function bilesenler(etkenMadde) {
  return String(etkenMadde ?? '').split('+').map(p => {
    const ad = p
      .replace(/^\s*\[[^\]]*\]\s*/, '')
      .replace(/^\s*%?\s*[\d.,]+\s*(%|m?g\s*\/\s*(l|kg)|ml\s*\/\s*l|m?g)?\s+/i, '')
      .trim();
    return { ad, anahtar: tuzsuz(norm(ad)) };
  }).filter(b => b.anahtar);
}

const urunAnahtari = urun => norm(String(urun ?? '').replace(/\((İMAL|İTHAL|IMAL|ITHAL)\)/gi, ''));

// Türkçe bulunma eki: biber→biberde, domates→domateste, hıyar→hıyarda, patlıcan→patlıcanda
export function bulunma(kelime) {
  const w = String(kelime).toLocaleLowerCase('tr-TR');
  const sesli = w.match(/[aeıioöuü]/g) || ['e'];
  const kalin = 'aıou'.includes(sesli[sesli.length - 1]);
  const sert = 'fstkçşhp'.includes(w[w.length - 1]);
  return `${w}${sert ? 't' : 'd'}${kalin ? 'a' : 'e'}`;
}

// Çok ürünlü tablodan (tablo.urunler) tek ürünün eski biçimdeki tablosunu üretir.
// sinirdaCikanMaddeler sınırdan dönen BİBER sevkiyatlarından gelir: "izinsiz" durumu biber içindir.
// Başka ürün için yalnızca yasak bilgisi ve sevkiyat sayısı korunur; ruhsat o ürünün kendi kaydından okunur.
export function urunTablosu(tablo, urun = 'biber') {
  if (!tablo.urunler) return tablo; // eski tek ürünlü biçim
  const u = tablo.urunler[urun];
  if (!u) throw new Error(`Tabloda ürün yok: ${urun}`);
  const biber = urun === 'biber';
  return {
    ...tablo,
    urun,
    yasakliMaddeler: tablo.yasakliMaddeler,
    biberdeKullanimiBitenler: u.kullanimiBitenler || [],
    sinirdaCikanMaddeler: tablo.sinirdaCikanMaddeler.map((s) => (biber ? s : {
      ...s,
      bugunDurum: s.bugunDurum === 'YASAK' ? 'YASAK' : '',
      hasadaKalanGun: [], kalintiSiniri: '', ruhsatliOlduguZararlilar: [],
      biberdeKullanimBitis: '', baskaSeraUrunundeRuhsat: '',
    })),
    kalintiSinirlari: u.kalintiSinirlari || [],
    ruhsatliKayitlar: u.ruhsatliKayitlar || [],
  };
}

// Tabloyu bir kez hazırlar. Uygulama açılışında çağır, sonucu sakla.
export function hazirla(tabloGirdi, urun = 'biber') {
  const tablo = urunTablosu(tabloGirdi, urun);
  const urunDe = bulunma(urun);
  const yasak = new Map();
  for (const y of tablo.yasakliMaddeler) for (const k of adAnahtarlari(y.ad)) yasak.set(k, y);
  const biten = new Map(tablo.biberdeKullanimiBitenler.map(b => [tuzsuz(norm(b.ad)), b]));
  const sinir = new Map(tablo.sinirdaCikanMaddeler.map(s => [tuzsuz(norm(s.ad)), s]));
  const kalinti = new Map();
  for (const k of tablo.kalintiSinirlari) {
    const a = tuzsuz(norm(String(k.ad).replace(/\([^)]*\)/g, ' ')));
    if (a && !kalinti.has(a)) kalinti.set(a, k.sinir);
  }
  const ruhsat = new Map();  // etken madde anahtarı -> kayıtlar
  const urunler = new Map(); // ticari ad anahtarı -> etken madde metni
  const adlar = new Map();   // etken madde anahtarı -> görünen ad
  for (const r of tablo.ruhsatliKayitlar) {
    for (const b of bilesenler(r.etkenMadde)) {
      if (!ruhsat.has(b.anahtar)) ruhsat.set(b.anahtar, []);
      ruhsat.get(b.anahtar).push(r);
      if (!adlar.has(b.anahtar)) adlar.set(b.anahtar, b.ad);
    }
    if (r.urun && r.etkenMadde) urunler.set(urunAnahtari(r.urun), r.etkenMadde);
  }
  for (const s of tablo.sinirdaCikanMaddeler) adlar.set(tuzsuz(norm(s.ad)), s.ad);
  return { tablo, urun, urunDe, yasak, biten, sinir, kalinti, ruhsat, urunler, adlar };
}

const zararliUyar = (zararliAdi, anahtarlar) => {
  if (!anahtarlar || !anahtarlar.length) return true;
  const z = norm(zararliAdi);
  return anahtarlar.some(a => z.includes(norm(a)));
};
const anahtarListesi = zararli =>
  zararli == null || zararli === '' ? [] : Array.isArray(zararli) ? zararli : [zararli];

// Yazılan metni etken maddelere çevirir. Ticari ad da olabilir.
export function pestisitCoz(h, girdi) {
  const g = tuzsuz(norm(girdi));
  if (!g) return [];
  if (h.yasak.has(g) || h.sinir.has(g) || h.ruhsat.has(g)) return [{ ad: h.adlar.get(g) ?? String(girdi).trim(), anahtar: g }];
  const u = h.urunler.get(urunAnahtari(girdi));
  if (u) return bilesenler(u).map(b => ({ ...b, urun: String(girdi).trim() }));
  const parcalar = bilesenler(girdi);
  if (parcalar.length > 1) return parcalar;
  return [{ ad: String(girdi).trim(), anahtar: g, bulunamadi: true }];
}

// Tek etken madde için sonuç.
function tekKarar(h, madde, { zararli, hasadaKalanGun, atildiMi, bugun }, birlesim) {
  const gun = bugun || new Date().toISOString().slice(0, 10);
  const a = madde.anahtar;
  const sinirKaydi = h.sinir.get(a);
  const temel = {
    pestisit: madde.ad,
    sinirdaParti: sinirKaydi ? sinirKaydi.sinirdanDonenParti : 0,
    kalintiSiniri: (sinirKaydi && sinirKaydi.kalintiSiniri) || h.kalinti.get(a) || '',
    gerekliGun: null, eksikGun: null, uyarilar: [],
  };
  const baska = sinirKaydi && sinirKaydi.baskaSeraUrunundeRuhsat;
  const izinsizSonuc = atildiMi ? SONUC.GEC_KALDIK : SONUC.DUR;
  const gecEk = atildiMi ? ' Pestisit atılmış. Hasattan önce analiz yaptır.' : '';

  // Soru 1: yasaklı mı?
  // Yasaklı listede kullanım bitiş tarihi ileride olan maddeler var (örnek: indoxacarb, 31.12.2027).
  // Bitiş tarihi gelmediyse madde hâlâ kullanılabilir; sadece uyarı verilir.
  const y = h.yasak.get(a);
  const bitis = (y && y.kullanimBitis) || (sinirKaydi && sinirKaydi.yasakKullanimBitis) || '';
  const tarihMi = /^\d{4}-\d{2}-\d{2}$/.test(bitis); // bazı kayıtlarda tarih yerine açıklama yazıyor
  const bitecek = tarihMi && bitis >= gun;
  if (bitecek) temel.uyarilar = [`${madde.ad} yasaklı listeye alındı. Kullanımı ${tarih(bitis)} tarihinde bitecek.`];
  if (!bitecek && (y || (sinirKaydi && sinirKaydi.bugunDurum === 'YASAK'))) {
    return { ...temel, sonuc: izinsizSonuc, sebepKodu: 'YASAKLI',
      gerekce: `${madde.ad} yasaklı.${tarihMi ? ' Kullanımı ' + tarih(bitis) + ' tarihinde bitti.' : bitis ? ' Bakanlık notu: ' + bitis : ''}${gecEk}` };
  }

  // Soru 2: biberde ruhsatı var mı?
  // Önce tam aynı bileşimdeki ürünlere bakılır. "Azoxystrobin" tek yazıldıysa karışım ürünlerin süresi alınmaz.
  const hepsi = h.ruhsat.get(a) || [];
  const tamAyni = hepsi.filter(r => bilesenler(r.etkenMadde).map(x => x.anahtar).sort().join('+') === birlesim);
  const kayitlar = tamAyni.length ? tamAyni : hepsi;
  const b = h.biten.get(a);
  const sinirIzinsiz = sinirKaydi && sinirKaydi.bugunDurum === 'IZINSIZ';
  if (b && (sinirIzinsiz || !kayitlar.length)) {
    return { ...temel, sonuc: izinsizSonuc, sebepKodu: 'BIBERDE_IZNI_BITTI',
      gerekce: `${madde.ad} için ${h.urunDe} izin ${tarih(b.bitis)} tarihinde bitti.${gecEk}`,
      uyarilar: baska ? [`Başka üründe ruhsatlı: ${baska}. Aynı alet kullanılıyor mu, sor.`] : [] };
  }
  if (sinirIzinsiz) {
    return { ...temel, sonuc: izinsizSonuc, sebepKodu: 'BIBERDE_RUHSAT_YOK',
      gerekce: `${madde.ad} için ${h.urunDe} ruhsat yok.${gecEk}`,
      uyarilar: baska ? [`Başka üründe ruhsatlı: ${baska}. Aynı alet kullanılıyor mu, sor.`] : [] };
  }
  if (!kayitlar.length) {
    if (sinirKaydi && sinirKaydi.bugunDurum === 'IZINLI') {
      // Sınır tablosunda izinli görünüyor ama sera kaydı bu dosyada yok: gün bilgisine bak.
      const gunler = (sinirKaydi.hasadaKalanGun || []).filter(n => typeof n === 'number');
      if (gunler.length) return gunKarari(temel, madde, Math.max(...gunler), hasadaKalanGun, atildiMi, h.urunDe);
    }
    return { ...temel, sonuc: SONUC.KONTROL_ET, sebepKodu: madde.bulunamadi ? 'AD_BULUNAMADI' : 'RUHSAT_BELIRSIZ',
      gerekce: madde.bulunamadi
        ? `"${madde.ad}" tabloda yok. Adı kontrol et. Ad doğruysa ${h.urunDe} ruhsat kaydı yok demektir.`
        : `${madde.ad} için ${h.urunDe} açık bir ruhsat kaydı bulunamadı. Bakanlık kaydından kontrol et.` };
  }

  // Soru 3: hasada gün yetiyor mu?
  const anahtarlar = anahtarListesi(zararli);
  const buZararli = kayitlar.filter(r => zararliUyar(r.zararli, anahtarlar));
  const uyarilar = [...temel.uyarilar];
  if (anahtarlar.length && !buZararli.length) {
    const digerleri = [...new Set(kayitlar.map(r => r.zararli))].slice(0, 3).join('; ');
    uyarilar.push(`${madde.ad} ${h.urunDe} ruhsatlı ama seçilen zararlı için kayıt yok. Kayıtlı olduğu zararlılar: ${digerleri}.`);
  }
  const bakilan = buZararli.length ? buZararli : kayitlar;
  const gunler = bakilan.map(r => r.hasadaKalanGun).filter(n => typeof n === 'number');
  if (!gunler.length) {
    return { ...temel, sonuc: SONUC.KONTROL_ET, sebepKodu: 'GUN_BILGISI_YOK', uyarilar,
      gerekce: `${madde.ad} ${h.urunDe} ruhsatlı. Hasada kalan süre tabloda yazmıyor. Etikete bak.` };
  }
  if (bakilan.some(r => r.hasadaKalanGun === null)) uyarilar.push('Bazı ürünlerde süre tabloda yazmıyor. Kullanılan ürünün etiketine bak.');
  const sonuc = gunKarari(temel, madde, Math.max(...gunler), hasadaKalanGun, atildiMi, h.urunDe);
  return { ...sonuc, uyarilar: [...new Set([...uyarilar, ...sonuc.uyarilar])] };
}

function gunKarari(temel, madde, gerekliGun, hasadaKalanGun, atildiMi, urunDe = 'biberde') {
  if (typeof hasadaKalanGun !== 'number' || Number.isNaN(hasadaKalanGun)) {
    return { ...temel, gerekliGun, sonuc: SONUC.KONTROL_ET, sebepKodu: 'HASAT_GUNU_GIRILMEDI',
      gerekce: `${madde.ad} ${urunDe} ruhsatlı. Hasada en az ${gerekliGun} gün gerekiyor. Hasada kalan günü gir.` };
  }
  const eksikGun = gerekliGun - hasadaKalanGun;
  if (eksikGun > 0) {
    return { ...temel, gerekliGun, eksikGun, sonuc: SONUC.BEKLE, sebepKodu: 'GUN_YETMIYOR',
      gerekce: atildiMi
        ? `${madde.ad} ${urunDe} ruhsatlı. Hasada ${gerekliGun} gün gerekiyor, ${hasadaKalanGun} gün var. Hasadı ${eksikGun} gün ertele.`
        : `${madde.ad} ${urunDe} ruhsatlı. Hasada ${gerekliGun} gün gerekiyor, ${hasadaKalanGun} gün var. ${eksikGun} gün eksik.` };
  }
  return { ...temel, gerekliGun, eksikGun: 0, sonuc: SONUC.UYGUN, sebepKodu: 'UYGUN',
    gerekce: `${madde.ad} ${urunDe} ruhsatlı. Hasada ${gerekliGun} gün gerekiyor, ${hasadaKalanGun} gün var. Yetiyor.` };
}

const tarih = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? `${m[3]}.${m[2]}.${m[1]}` : iso; };
const AGIRLIK = [SONUC.UYGUN, SONUC.KONTROL_ET, SONUC.BEKLE, SONUC.DUR, SONUC.GEC_KALDIK];

// Ana fonksiyon.
// girdi = { pestisit: 'formetanate' | 'SPINTOR 240 SC', zararli: ['trips'] | null,
//           hasadaKalanGun: 12 | null, atildiMi: false, bugun: '2026-12-20' (boşsa bugünün tarihi) }
// Karışımda her etken madde ayrı kontrol edilir; en ağır sonuç geçerlidir.
export function kararVer(h, girdi) {
  const maddeler = pestisitCoz(h, girdi.pestisit);
  if (!maddeler.length) {
    return { sonuc: SONUC.KONTROL_ET, sebepKodu: 'PESTISIT_GIRILMEDI', gerekce: 'Pestisit adı girilmedi.',
      pestisit: '', maddeler: [], secenekler: [], uyarilar: [], gerekliGun: null, eksikGun: null, sinirdaParti: 0, kalintiSiniri: '' };
  }
  const birlesim = maddeler.map(m => m.anahtar).sort().join('+');
  const tekler = maddeler.map(m => tekKarar(h, m, girdi, birlesim));
  const enAgir = tekler.reduce((a, b) => (AGIRLIK.indexOf(b.sonuc) > AGIRLIK.indexOf(a.sonuc) ? b : a));
  // secenekYok: liste ekranında her ilaç için çağrılırken seçenek hesaplanmaz (hız)
  const secenekler = enAgir.sonuc === SONUC.UYGUN || girdi.secenekYok ? [] : pestisitListesi(h, girdi.zararli).uygun.slice(0, 3);
  return {
    ...enAgir,
    pestisit: maddeler.map(m => m.ad).join(' + '),
    girilen: String(girdi.pestisit).trim(),
    maddeler: tekler,
    uyarilar: [...new Set(tekler.flatMap(t => t.uyarilar))],
    secenekler,
  };
}

// 2. ekran: seçilen zararlı için pestisit listesi.
// uygun: biberde ruhsatlı olanlar, ürün sayısına göre sıralı.
// uygunOlmayan: yasaklı ya da biberde ruhsatsız olup sınırda en çok çıkanlar.
export function pestisitListesi(h, zararli) {
  const anahtarlar = anahtarListesi(zararli);
  const grup = new Map();
  for (const r of h.tablo.ruhsatliKayitlar) {
    if (!zararliUyar(r.zararli, anahtarlar)) continue;
    const bs = bilesenler(r.etkenMadde);
    if (!bs.length) continue;
    const anahtar = bs.map(b => b.anahtar).join('+');
    if (!grup.has(anahtar)) grup.set(anahtar, { ad: bs.map(b => b.ad).join(' + '), anahtar, urunler: new Set(), gunler: new Set(), gunYok: false, grup: r.grup, dozlar: new Set(), zararlilar: new Set() });
    const g = grup.get(anahtar);
    if (r.urun) g.urunler.add(urunAnahtari(r.urun));
    if (typeof r.hasadaKalanGun === 'number') g.gunler.add(r.hasadaKalanGun); else g.gunYok = true;
    if (r.doz) g.dozlar.add(r.doz);
    g.zararlilar.add(r.zararli);
  }
  const uygun = [...grup.values()].map(g => ({
    ad: g.ad, anahtar: g.anahtar, grup: g.grup,
    urunSayisi: g.urunler.size,
    hasadaKalanGun: g.gunler.size ? Math.max(...g.gunler) : null,
    gunBilgisiEksik: g.gunYok,
    dozlar: [...g.dozlar], zararlilar: [...g.zararlilar],
  })).sort((a, b) => b.urunSayisi - a.urunSayisi || a.ad.localeCompare(b.ad));

  const uygunOlmayan = h.tablo.sinirdaCikanMaddeler
    .filter(s => s.bugunDurum === 'YASAK' || s.bugunDurum === 'IZINSIZ')
    .map(s => ({
      ad: s.ad, durum: s.bugunDurum, sinirdaParti: s.sinirdanDonenParti,
      not: s.bugunDurum === 'YASAK'
        ? `yasaklı${s.yasakKullanimBitis ? ', kullanımı ' + tarih(s.yasakKullanimBitis) + ' tarihinde bitti' : ''}`
        : s.biberdeKullanimBitis ? `${h.urunDe} izni ${tarih(s.biberdeKullanimBitis)} tarihinde bitti` : `${h.urunDe} ruhsatı yok`,
      baskaSeraUrunundeRuhsat: s.baskaSeraUrunundeRuhsat || '',
    }))
    .sort((a, b) => b.sinirdaParti - a.sinirdaParti);
  return { uygun, uygunOlmayan };
}

// Karar kapatılırken "uyuldu mu" bilgisini üretir.
// DUR: pestisit atılmadıysa uyuldu. BEKLE: beklendiyse uyuldu. UYGUN: uyuldu sayılır.
// GEC_KALDIK: her zaman uyulmadı. KONTROL_ET: puana girmez (null).
export function uyulduMu(sonuc, mudahale) {
  // mudahale: 'UYGULANDI' | 'UYGULANMADI' (DUR, UYGUN için) ya da 'BEKLENDI' | 'BEKLENMEDI' (BEKLE için)
  if (sonuc === SONUC.GEC_KALDIK) return false;
  if (sonuc === SONUC.DUR) return mudahale === 'UYGULANMADI';
  if (sonuc === SONUC.BEKLE) return mudahale === 'BEKLENDI';
  if (sonuc === SONUC.UYGUN) return true;
  return null;
}

// Çiftçinin uyum puanı. Formül bizim önerimiz; pilotta denenecek.
// puan = 5 × (uyulan karar ÷ kapatılan karar), yarım puana yuvarlanır.
// 3'ten az kapatılmış karar varsa puan verilmez.
export function uyumPuani(kayitlar, enAz = 3) {
  const kapali = (kayitlar || []).filter(k => k.uyuldu === true || k.uyuldu === false);
  const uyulan = kapali.filter(k => k.uyuldu).length;
  const sebepler = kapali.filter(k => !k.uyuldu).map(k =>
    k.sonuc === SONUC.GEC_KALDIK ? `Geç kaldık: ${k.pestisit}`
    : k.sonuc === SONUC.DUR ? `Dur denildi, uygulandı: ${k.pestisit}`
    : `Bekle denildi, beklenmedi: ${k.pestisit}`);
  if (kapali.length < enAz) return { puan: null, kapatilan: kapali.length, uyulan, sebepler, not: 'Yeterli kayıt yok' };
  return { puan: Math.round((5 * uyulan / kapali.length) * 2) / 2, kapatilan: kapali.length, uyulan, sebepler, not: '' };
}
