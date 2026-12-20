// Uygulamanın (mock backend) okuduğu tabloları kurar.
// Girdi:  data/kaynak/biber_tablo.json (biber, BKÜ 19.12.2026), data/bku/*_tavsiye.json, data/bku/mrl.json,
//         data/kaynak/6_sinirdan_donen_partiler.csv (RASFF)
// Çıktı:  src/mock/veri/tablo.json, src/mock/veri/sinir.json
// Kullanım: node scripts/bku/build_table.mjs
import fs from 'node:fs';
import path from 'node:path';

const read = (p) => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const biber = read('data/kaynak/biber_tablo.json');
const mrl = fs.existsSync('data/bku/mrl.json') ? read('data/bku/mrl.json') : null;

const CROPS = { domates: 'domates', hıyar: 'hiyar', patlıcan: 'patlican' }; // uygulama anahtarı → dosya adı
const slim = (r) => ({ zararli: r.zararli, etkenMadde: r.etkenMadde, urun: r.urun, grup: r.grup, doz: r.doz, hasadaKalanGun: r.hasadaKalanGun });

const urunler = {
  biber: {
    kaynakTarihi: biber.indirmeTarihi,
    ruhsatliKayitlar: biber.ruhsatliKayitlar.map(slim),
    kalintiSinirlari: biber.kalintiSinirlari,
    kullanimiBitenler: biber.biberdeKullanimiBitenler,
  },
};
const eksikler = {};
for (const [key, file] of Object.entries(CROPS)) {
  const p = `data/bku/${file}_tavsiye.json`;
  if (!fs.existsSync(p)) {
    console.warn(`!! ${p} yok: ${key} için ruhsat verisi eklenmedi`);
    continue;
  }
  const d = read(p);
  const kayitlar = d.kayitlar
    .filter((r) => r.durum === 'Ruhsatlı' && r.etken_madde)
    .map((r) => ({ zararli: r.zararli, etkenMadde: r.etken_madde, urun: r.urun, grup: r.grup, doz: r.doz, hasadaKalanGun: r.hasada_kalan_gun }));
  // Aynı içerikli satırları teke indir (farklı bitki başlıklarında tekrar eden kayıtlar)
  const seen = new Set();
  const tekil = kayitlar.filter((r) => {
    const k = JSON.stringify(r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  urunler[key] = {
    kaynakTarihi: d.indirmeTarihi,
    ruhsatliKayitlar: tekil,
    kalintiSinirlari: (mrl?.urunler?.[file]?.sinirlar || []).map((s) => ({ ad: s.ad, sinir: s.sinir, not: s.not || '' })),
    kullanimiBitenler: [],
  };
  if (d.eksikler?.length) eksikler[key] = d.eksikler;
}

const tablo = {
  aciklama:
    'Sera sebzeleri için karar tablosu. Kaynak: T.C. Tarım ve Orman Bakanlığı BKÜ Veri Tabanı (bku.tarimorman.gov.tr). ' +
    'Sınırdan dönen parti sayıları: RASFF biber kayıtları, 2020 – 19.11.2026 (fruit-risk.com üzerinden, CC-BY-4.0). ' +
    'Gösterim amaçlıdır; resmî karar için veritabanının güncel hali geçerlidir.',
  indirmeTarihi: biber.indirmeTarihi,
  yasakliMaddeler: biber.yasakliMaddeler,
  sinirdaCikanMaddeler: biber.sinirdaCikanMaddeler,
  urunler,
  eksikler,
};
fs.mkdirSync('src/mock/veri', { recursive: true });
fs.writeFileSync('src/mock/veri/tablo.json', JSON.stringify(tablo));

// ── RASFF: sınırdan dönen biber partileri ──
const csv = fs.readFileSync('data/kaynak/6_sinirdan_donen_partiler.csv', 'utf8').replace(/^\uFEFF/, '');
const rows = csv.trim().split(/\r?\n/).slice(1).map((l) => l.split(';').map((c) => c.replace(/^"|"$/g, '')));
const years = {};
for (const [, tarih, , sinif] of rows) {
  const y = tarih.slice(0, 4);
  years[y] ||= { year: Number(y), count: 0, banned: 0, unregistered: 0 };
  years[y].count += 1;
  if (sinif === 'YASAK_MADDE_VAR') years[y].banned += 1;
  if (sinif === 'BIBERDE_IZINSIZ_MADDE_VAR') years[y].unregistered += 1;
}
const yearList = Object.values(years).sort((a, b) => a.year - b.year);
const last = yearList[yearList.length - 1];
const sinir = {
  source: 'RASFF biber kayıtları (fruit-risk.com, CC-BY-4.0) + BKÜ ruhsat tablosu. Eşleştirme bizim hesabımızdır.',
  period: `2020 – 19.11.2026`,
  total: rows.length,
  years: yearList,
  latest: { year: last.year, total: last.count, wrong: last.banned + last.unregistered, banned: last.banned, unregistered: last.unregistered },
  top: biber.sinirdaCikanMaddeler
    .slice()
    .sort((a, b) => b.sinirdanDonenParti - a.sinirdanDonenParti)
    .slice(0, 8)
    .map((s) => ({ substance: s.ad, count: s.sinirdanDonenParti, status: s.bugunDurum, other_crops: s.baskaSeraUrunundeRuhsat || '' })),
};
fs.writeFileSync('src/mock/veri/sinir.json', JSON.stringify(sinir, null, 1));

// ── Özet ──
for (const [k, u] of Object.entries(urunler)) {
  const etken = new Set(u.ruhsatliKayitlar.map((r) => r.etkenMadde)).size;
  const urun = new Set(u.ruhsatliKayitlar.map((r) => r.urun).filter(Boolean)).size;
  console.log(`${k.padEnd(9)} ${String(u.ruhsatliKayitlar.length).padStart(5)} ruhsatlı kayıt · ${etken} etken madde metni · ${urun} ticari ürün · ${u.kalintiSinirlari.length} kalıntı sınırı`);
}
console.log(`RASFF: ${sinir.total} parti, ${last.year}: ${sinir.latest.wrong}/${sinir.latest.total} yanlış madde`);
console.log(`Boyut: tablo.json ${(fs.statSync('src/mock/veri/tablo.json').size / 1024).toFixed(0)} KB`);
if (Object.keys(eksikler).length) console.log('Eksik notları:', JSON.stringify(eksikler).slice(0, 600));
