// Çalıştır: npm test   (node src/mock/motor/karar_motoru.test.mjs)
// Gerçek tabloyla (src/mock/veri/tablo.json) çalışır. Hepsi geçmeden demoya çıkma.
// T1–T16: önceki biber testleri (aynen). T20+: çok ürünlü tablo testleri.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { katalogKur } from '../katalog_kur.mjs';
import { hazirla, kararVer, pestisitListesi, uyumPuani, uyulduMu, norm, bulunma, SONUC } from './karar_motoru.mjs';

const kok = path.dirname(fileURLToPath(import.meta.url));
const tablo = JSON.parse(fs.readFileSync(path.join(kok, '..', 'veri', 'tablo.json'), 'utf8'));
const h = hazirla(tablo);

let gecen = 0, kalan = 0;
const esit = (ad, gelen, beklenen) => {
  const ok = JSON.stringify(gelen) === JSON.stringify(beklenen);
  ok ? gecen++ : kalan++;
  console.log(`${ok ? 'GEÇTİ' : 'KALDI'}  ${ad}${ok ? '' : `\n        gelen: ${JSON.stringify(gelen)}\n        beklenen: ${JSON.stringify(beklenen)}`}`);
};
const trips = ['trips'];

// 1. Biberde ruhsatı olmayan pestisit
let k = kararVer(h, { pestisit: 'formetanate', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T1 formetanate → DUR', [k.sonuc, k.sebepKodu, k.sinirdaParti], ['DUR', 'BIBERDE_RUHSAT_YOK', 85]);
esit('T1 ilk seçenek spinosad, 3 gün', [k.secenekler[0].ad, k.secenekler[0].hasadaKalanGun], ['Spinosad', 3]);
esit('T1 başka üründe ruhsat uyarısı var', k.uyarilar.length, 1);

// 2. Yasaklı pestisit, üç farklı yazım
for (const yazim of ['chlorpyrifos-methyl', 'Chlorpyrifos methyl', 'CHLORPYRIFOS-METHYL']) {
  k = kararVer(h, { pestisit: yazim, zararli: trips, hasadaKalanGun: 12, atildiMi: false });
  esit(`T2 "${yazim}" → DUR yasaklı, 106 parti`, [k.sonuc, k.sebepKodu, k.sinirdaParti], ['DUR', 'YASAKLI', 106]);
}
esit('T2 gerekçede bitiş tarihi', k.gerekce.includes('31.12.2021'), true);
k = kararVer(h, { pestisit: 'chlorpyrifos', zararli: null, hasadaKalanGun: 12, atildiMi: false });
esit('T2 chlorpyrifos ayrı madde, o da yasaklı (21.05.2020)', [k.sonuc, k.gerekce.includes('21.05.2020')], ['DUR', true]);

// 3. Biberde izni bitmiş pestisit
k = kararVer(h, { pestisit: 'acetamiprid', zararli: null, hasadaKalanGun: 30, atildiMi: false });
esit('T3 acetamiprid → DUR, izni 31.03.2025 bitti', [k.sonuc, k.sebepKodu, k.sinirdaParti, k.gerekce.includes('31.03.2025')], ['DUR', 'BIBERDE_IZNI_BITTI', 136, true]);

// 4. Ruhsatlı, gün yetiyor
k = kararVer(h, { pestisit: 'spinosad', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T4 spinosad, 12 gün → UYGUN', [k.sonuc, k.gerekliGun, k.kalintiSiniri], ['UYGUN', 3, '0,6']);

// 5. Ruhsatlı, gün yetmiyor
k = kararVer(h, { pestisit: 'spinosad', zararli: trips, hasadaKalanGun: 2, atildiMi: false });
esit('T5 spinosad, 2 gün → BEKLE, 1 gün eksik', [k.sonuc, k.gerekliGun, k.eksikGun], ['BEKLE', 3, 1]);

// 6. Atılmış, ruhsatlı, gün yetmiyor
k = kararVer(h, { pestisit: 'fosthiazate', zararli: ['nematod'], hasadaKalanGun: 20, atildiMi: true });
esit('T6 fosthiazate atıldı, 20 gün → BEKLE, 29 gün ertele', [k.sonuc, k.gerekliGun, k.eksikGun], ['BEKLE', 49, 29]);

// 7. Atılmış, ruhsatsız
k = kararVer(h, { pestisit: 'formetanate', zararli: trips, hasadaKalanGun: 12, atildiMi: true });
esit('T7 formetanate atıldı → GEÇ KALDIK', [k.sonuc, k.gerekce.includes('analiz')], ['GEC_KALDIK', true]);

// 8. Ticari ad
k = kararVer(h, { pestisit: 'SPINTOR 240 SC', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T8 ticari ad SPINTOR 240 SC → spinosad, UYGUN', [k.sonuc, k.pestisit], ['UYGUN', 'Spinosad']);

// 9. Yanlış yazılmış ad: "ruhsatı yok" DEMEZ, "kontrol et" der
k = kararVer(h, { pestisit: 'spinozad', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T9 bilinmeyen ad → KONTROL_ET', [k.sonuc, k.sebepKodu], ['KONTROL_ET', 'AD_BULUNAMADI']);

// 10. Hasat günü girilmemiş
k = kararVer(h, { pestisit: 'spinosad', zararli: trips, hasadaKalanGun: null, atildiMi: false });
esit('T10 gün girilmedi → KONTROL_ET', [k.sonuc, k.sebepKodu, k.gerekliGun], ['KONTROL_ET', 'HASAT_GUNU_GIRILMEDI', 3]);

// 11. Karışım: biri ruhsatlı, biri ruhsatsız → en ağır sonuç
k = kararVer(h, { pestisit: 'spinosad + formetanate', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T11 karışım → DUR', [k.sonuc, k.maddeler.map(m => m.sonuc)], ['DUR', ['UYGUN', 'DUR']]);

// 12. Ruhsatlı ama seçilen zararlı için kayıt yok → uyarı
k = kararVer(h, { pestisit: 'fosthiazate', zararli: trips, hasadaKalanGun: 60, atildiMi: false });
esit('T12 zararlı uymuyor → UYGUN + uyarı', [k.sonuc, k.uyarilar.some(u => u.includes('seçilen zararlı'))], ['UYGUN', true]);

// 13. Pestisit listesi
const l = pestisitListesi(h, trips);
esit('T13 trips listesi: ilk iki satır', l.uygun.slice(0, 2).map(u => [u.ad, u.urunSayisi, u.hasadaKalanGun]), [['Spinosad', 38, 3], ['Spinetoram', 11, 3]]);
esit('T13 uygun olmayan: ilk üç satır', l.uygunOlmayan.slice(0, 3).map(u => [u.ad, u.sinirdaParti, u.durum]),
  [['acetamiprid', 136, 'IZINSIZ'], ['chlorpyrifos-methyl', 106, 'YASAK'], ['formetanate', 85, 'IZINSIZ']]);

// 14. Motor, tablodaki 45 maddenin hazır durumuyla aynı sonucu veriyor mu?
const uyusmayan = tablo.sinirdaCikanMaddeler.filter(s => {
  const r = kararVer(h, { pestisit: s.ad, zararli: null, hasadaKalanGun: 365, atildiMi: false, bugun: '2026-12-20' }).sonuc;
  const beklenen = s.bugunDurum === 'YASAK' || s.bugunDurum === 'IZINSIZ' ? 'DUR' : s.bugunDurum === 'IZINLI' ? ['UYGUN', 'KONTROL_ET'] : ['KONTROL_ET'];
  return ![].concat(beklenen).includes(r);
}).map(s => `${s.ad}:${s.bugunDurum}`);
esit('T14 sınırda çıkan 45 maddenin hepsi tabloyla uyumlu', uyusmayan, []);

// 14b. Yasaklı listede ama kullanım bitişi ileride: bugün kullanılabilir, uyarı verilir
k = kararVer(h, { pestisit: 'indoxacarb', zararli: ['yesilkurt'], hasadaKalanGun: 10, atildiMi: false, bugun: '2026-12-20' });
esit('T14b indoxacarb 2026 → UYGUN + bitiş uyarısı', [k.sonuc, k.gerekliGun, k.uyarilar.some(u => u.includes('31.12.2027'))], ['UYGUN', 3, true]);
k = kararVer(h, { pestisit: 'indoxacarb', zararli: ['yesilkurt'], hasadaKalanGun: 10, atildiMi: false, bugun: '2028-01-01' });
esit('T14b indoxacarb 2028 → DUR yasaklı', [k.sonuc, k.sebepKodu], ['DUR', 'YASAKLI']);
k = kararVer(h, { pestisit: 'methyl bromide', zararli: null, hasadaKalanGun: 30, atildiMi: false });
esit('T14b methyl bromide (tarih yerine açıklama yazıyor) → DUR', [k.sonuc, k.sebepKodu, k.gerekce.includes('Bakanlık notu')], ['DUR', 'YASAKLI', true]);
k = kararVer(h, { pestisit: 'emamectin benzoate', zararli: null, hasadaKalanGun: 30, atildiMi: false });
esit('T14c emamectin benzoate → UYGUN', k.sonuc, 'UYGUN');

// 14d. Tek madde yazılınca karışım ürünün süresi alınmaz
k = kararVer(h, { pestisit: 'azoxystrobin', zararli: ['kulleme'], hasadaKalanGun: 12, atildiMi: false });
esit('T14d azoxystrobin tek, külleme, 12 gün → UYGUN (3 gün)', [k.sonuc, k.gerekliGun], ['UYGUN', 3]);

// 15. Uyum puanı
esit('T15 uyulduMu', [uyulduMu('DUR', 'UYGULANMADI'), uyulduMu('DUR', 'UYGULANDI'), uyulduMu('BEKLE', 'BEKLENDI'), uyulduMu('GEC_KALDIK', 'UYGULANDI'), uyulduMu('KONTROL_ET', 'UYGULANDI')], [true, false, true, false, null]);
const p = uyumPuani([
  { sonuc: 'DUR', pestisit: 'acetamiprid', uyuldu: true }, { sonuc: 'UYGUN', pestisit: 'spinosad', uyuldu: true },
  { sonuc: 'BEKLE', pestisit: 'fosthiazate', uyuldu: true }, { sonuc: 'UYGUN', pestisit: 'spinetoram', uyuldu: true },
  { sonuc: 'GEC_KALDIK', pestisit: 'formetanate', uyuldu: false },
]);
esit('T15 5 karardan 4’üne uyuldu → 4 puan', [p.puan, p.kapatilan, p.uyulan, p.sebepler], [4, 5, 4, ['Geç kaldık: formetanate']]);
esit('T15 2 kayıt → puan yok', uyumPuani([{ sonuc: 'DUR', uyuldu: true }, { sonuc: 'UYGUN', uyuldu: true }]).puan, null);
esit('T16 norm', [norm('İki Noktalı KIRMIZIÖRÜMCEK'), norm('chlorpyrifos-methyl')], ['ikinoktalikirmiziorumcek', 'chlorpyrifosmethyl']);

// 20. Ürün parametresi ve Türkçe ek
esit('T20 bulunma eki', ['biber', 'domates', 'hıyar', 'patlıcan'].map(bulunma), ['biberde', 'domateste', 'hıyarda', 'patlıcanda']);

// 21. Biber: hasada gün yetmiyor, ticari ad, yazım hatası
k = kararVer(h, { pestisit: 'abamectin', zararli: null, hasadaKalanGun: 12, atildiMi: false });
esit('T21 abamectin biber 12 gün → BEKLE, 28 gün gerekiyor, 16 eksik', [k.sonuc, k.gerekliGun, k.eksikGun], ['BEKLE', 28, 16]);
k = kararVer(h, { pestisit: 'SPINTOR 240 SC', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T21 SPINTOR 240 SC → spinosad, UYGUN', [k.pestisit.toLowerCase(), k.sonuc], ['spinosad', 'UYGUN']);
k = kararVer(h, { pestisit: 'spinozad', zararli: trips, hasadaKalanGun: 12, atildiMi: false });
esit('T21 spinozad (yazım hatası) → KONTROL_ET, Dur değil', [k.sonuc, k.sebepKodu], ['KONTROL_ET', 'AD_BULUNAMADI']);

// 22. Domates: komşu ürün ilaçları domateste ruhsatlı (K5 bulgusu, BKÜ'den çekilen veri)
if (tablo.urunler && tablo.urunler.domates) {
  const hd = hazirla(tablo, 'domates');
  for (const ad of ['formetanate', 'pirimiphos-methyl', 'cyflumetofen', 'fenamiphos', 'tau-fluvalinate']) {
    const kd = kararVer(hd, { pestisit: ad, zararli: null, hasadaKalanGun: 200, atildiMi: false });
    esit(`T22 ${ad} domateste ruhsatlı (biberde değil)`, [kd.sonuc, kararVer(h, { pestisit: ad, zararli: null, hasadaKalanGun: 200, atildiMi: false }).sonuc], ['UYGUN', 'DUR']);
  }
  const kc = kararVer(hd, { pestisit: 'chlorpyrifos-methyl', zararli: null, hasadaKalanGun: 30, atildiMi: false });
  esit('T22 chlorpyrifos-methyl domateste de yasaklı', [kc.sonuc, kc.sebepKodu], ['DUR', 'YASAKLI']);
  const kf = kararVer(hd, { pestisit: 'formetanate', zararli: null, hasadaKalanGun: 5, atildiMi: false });
  esit('T22 formetanate domates 5 gün → BEKLE, metin "domateste"', [kf.sonuc, kf.gerekce.includes('domateste')], ['BEKLE', true]);
} else {
  console.log('ATLANDI T22: tabloda domates yok (scripts/bku/fetch_tavsiye.mjs çalıştırılmamış)');
}

// 30. Katalog: alternatif öneri ve ad çözme (yapay zekâ sunucusu da bunları kullanır)
{
  const K = katalogKur(tablo);
  const a = K.alternatifler('formetanate', 'biber', { pest: 'trips', harvestDays: 5 });
  const adlar = a.adaylar.map((x) => x.active_substance.toLowerCase());
  esit('T30 formetanate biber trips 5 gün → spinosad ve spinetoram önerilir, formetanate önerilmez',
    [adlar.includes('spinosad'), adlar.includes('spinetoram'), adlar.includes('formetanate')], [true, true, false]);
  esit('T30 5 güne yetişmeyen aday yok', a.adaylar.every((x) => x.phi_days !== null && x.phi_days <= 5), true);
  const b = K.alternatifler('formetanate', 'biber', {});
  esit('T30 zararlı verilmezse maddenin kayıtlarından bulunur (Trips)', b.zararlilar, ['Trips']);
  esit('T30 cozAd SPINTOR 240 SC → spinosad', K.cozAd('SPINTOR 240 SC'), ['spinosad']);
  const kk = K.ilacKontrol('abamectin', 'biber', { harvestDays: 12 });
  esit('T30 ilacKontrol abamectin biber 12 gün → BEKLE, 16 gün eksik', [kk.sonuc, kk.eksik_gun], ['BEKLE', 16]);
}

console.log(`\n${gecen} geçti, ${kalan} kaldı`);
process.exit(kalan ? 1 : 0);
