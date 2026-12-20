# Sera İlaç Kontrol

Zincir market ve ihracatçı firmaların ziraat mühendisleri için sera sebzesi ilaç kontrol uygulaması.
Amaç: çiftçi doğru ilacı kullansın, ürün en yüksek verimle ve **kalıntısız** alınsın.

**Expo SDK 58 · React Native · react-native-svg · lucide-react-native · Manrope**
iOS, Android ve web'de aynı koddan çalışır. Web'de geniş ekranda 390×844 telefon çerçevesinde açılır.

## Ekranlar

| Sekme | İçerik |
|---|---|
| **Çiftçiler** (açılış) | Arama, ürün/karar filtreleri, 3 sayı kartı, çiftçi kartları → detay (parseller, ilaç kontrolü, testler) |
| **+ Yeni çiftçi** | Ad, ilçe, ÇKS (isteğe bağlı), parseller (sera/tarla, dekar, ürün). Birden çok üründe bilgi notu |
| **İlaçlar** | Gerçek Bakanlık verisi. Seçili çiftçinin her ürünü için ayrı ruhsat rozeti, hasada kalan gün, yasaklılar, **çapraz uyarı**. Etken madde / ticari ad araması, zararlı filtresi, "Hasada kaç gün var?" kontrolü, sınırda kaç partide çıktığı |
| **Testler** | Karar bekleyenler üstte. Madde bazında değer / yasal sınır çubuğu. Mühendis kararı: Dur / Bekle / Uygula + not |
| **Raporlar** | Bu hafta / Bu ay / Sezon. Karar dağılımı, çiftçi, test, uyarı sayıları, en çok uyarı veren ilaçlar, sınırdan dönen biber partileri (RASFF 2020–2026), PDF, yöneticiye gönder |

Karar her zaman mühendisindir; sistem yalnızca veriyi gösterir.

## Çalıştırma

```bash
npm install
npm start          # QR kodu Expo Go ile okutun (iOS/Android)
npm run web        # tarayıcıda http://localhost:8081
npm test           # karar motoru testleri (gerçek tabloyla)
```

## Veri

Ruhsat ve kalıntı verisi **T.C. Tarım ve Orman Bakanlığı BKÜ Veri Tabanı**'ndan (bku.tarimorman.gov.tr) alınmıştır.
Sınırdan dönen parti sayıları **RASFF** biber kayıtlarıdır (rasff.fruit-risk.com, CC-BY-4.0). Ayrıntı: [data/kaynak/README.md](data/kaynak/README.md).

| Ürün | Kaynak |
|---|---|
| Biber | BKÜ, 19.12.2026 (önceki çalışmadan) |
| Domates, hıyar, patlıcan | BKÜ tavsiye araması, `scripts/bku/fetch_tavsiye.mjs` ile çekildi |
| Kalıntı sınırları (4 ürün) | BKÜ MRL oranları, `scripts/bku/fetch_mrl.mjs` |

Veriyi yenilemek için:

```bash
npm run veri:indir   # BKÜ'den tavsiye kayıtları ve kalıntı sınırları (yavaş, kibar hız)
npm run veri:kur     # src/mock/veri/tablo.json ve sinir.json'ı yeniden kurar
npm test
```

Karar kuralı `src/mock/motor/karar_motoru.mjs` içindedir: yasaklı mı → üründe ruhsatı var mı → hasada gün yetiyor mu.
Yazım farkı, ticari ad, karışım ve ileri tarihli yasak gibi özel durumlar testlerle korunur. Bilinmeyen ad "ruhsatsız" sayılmaz, "kontrol et" der.

**Gösterim amaçlıdır.** Resmî karar için Bakanlık veritabanının güncel hali geçerlidir. Kalıntı sınırları Türkiye sınırlarıdır;
AB sınırları kontrol edilmedi. "Sınırda N partide çıktı" ve 2026'daki 31/45 eşleştirmesi bizim hesabımızdır, resmî istatistik değildir.

## Canlıya alma (Expo / EAS)

İlk sefer (bir kere):

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # app.json'a projectId yazar, bunu commit'leyin
```

**Web (jüri linki) — EAS Hosting:**

```bash
npm run deploy                   # dist/ üretir ve https://<ad>.expo.app adresine yayınlar
```

**Telefon — Expo Go ile anında güncelleme (EAS Update):**

```bash
npx eas-cli@latest update:configure   # bir kere
npm run update                        # güncel kodu yayınlar; Expo Go'da açılır
```

**Android APK (isteğe bağlı):** `npm run build:apk`

**GitHub'dan otomatik yayın:** `.github/workflows/deploy-web.yml`, `main`'e her push'ta web'i derler.
Repo ayarlarında `EXPO_TOKEN` secret'ı tanımlıysa (expo.dev → Access tokens) EAS Hosting'e de yükler;
tanımlı değilse yalnızca derler. Bunun için önce `eas init` ile gelen `projectId` commit'lenmiş olmalı.

## Backend uyumu

Tüm veri çağrıları **`src/api.js`** içinde. `EXPO_PUBLIC_API_URL` boşken istekler bellek içi mock sunucuya
(`src/mock/server.js`) gider; backend hazır olunca:

```bash
cp .env.example .env
# .env → EXPO_PUBLIC_API_URL=https://api.ornek.com
```

Başka dosya değişmez. Uçlar:

```
GET  /farmers?search=&crop=&pending=     POST /farmers
GET  /farmers/:id
GET  /pesticides?farmer_id=&pest=&search=&harvest_days=&status=all|ok|warn|banned
                                         (her ilaç + results[] + cross_warning)
GET  /pests                              (ana zararlı grupları: [{ key, label }])
GET  /border-stats                       (RASFF: yıllık dönen parti, en çok çıkan maddeler)
GET  /data-info                          (veri tarihi, ürün başına kayıt sayısı)
GET  /tests?status=pending|decided       GET  /tests/:id
POST /tests/:id/decision   { value, note }
GET  /reports?period=week|month|season   POST /reports/send  { period, to }
```

Alan adları şartnamedeki gibidir (`Farmer`, `Parcel`, `Pesticide`, `CropCheck`, `LabTest`, `Decision`, `Report`).
Mock'ta şartnameye eklenen iki küçük şey var, backend'in de sağlaması önerilir:

- `GET /farmers` yanıtında her çiftçide `pending_tests` (karar bekleyen test sayısı — "Karar bekliyor" noktası için)
- `GET /tests?farmer_id=` (çiftçi detayındaki test listesi için)
- `GET /pesticides` her ilaçta ek alanlar: `product_count` (ruhsatlı ürün sayısı), `border_rejections` (sınırda çıktığı
  biber partisi), `mrl_mgkg` (ürün bazında Türkiye kalıntı sınırı), `ended_on` (üründe izninin bittiği tarih),
  `other_crops_note`. `results[]` öğesinde `phi_fits` ve `missing_days` (hasada gün verildiyse).
- `LabTest.findings[]` öğesinde `mrl_default: true` → o madde için tabloda sınır yok, 0,01 varsayıldı.

**Çapraz uyarıyı ve hasada gün kontrolünü frontend hesaplamaz**; backend'in `cross_warning`, `phi_fits` alanlarını gösterir.
Mock'ta bunlar `src/mock/katalog.js` içinde karar motoruyla gerçek ruhsat tablosundan hesaplanır.

## Demo verisi

Çiftçiler ve laboratuvar ölçümleri **örnektir**; gerçek kişi adı yoktur ("Çiftçi A. K. · Kumluca").
Ruhsat durumu, hasada kalan gün ve yasal sınırlar ise gerçek BKÜ verisinden gelir.

- Çiftçi A. K.: biber + domates. formetanate ve pirimiphos-methyl domateste ruhsatlı, biberde değil → çapraz uyarı
  (BKÜ'de de böyle). spinosad ikisinde de uygun (biberde hasada 3 gün). chlorpyrifos-methyl yasaklı.
- Biber testi: spinosad 0,12 / 0,6 · pyridaben 0,41 / 0,3 · formetanate tespit (biberde ruhsatsız, varsayılan sınır 0,01).

## Klasör yapısı

```
App.js                  gezinme (sekme + yığın), yazı tipi, web telefon çerçevesi
src/api.js              TÜM veri çağrıları
src/mock/               sahte backend: server.js (uçlar), katalog.js (ilaç listesi), data.js (demo çiftçi/test)
src/mock/motor/         karar motoru + testleri
src/mock/veri/          gerçek tablolar (BKÜ, RASFF) — scripts/bku ile üretilir
scripts/bku/            BKÜ'den veri çekme ve tablo kurma betikleri
data/                   ham kaynak dosyalar
src/theme.js            sabit tasarım dili (renk, yazı, köşe)
src/components/         ortak UI, yüzen sekme çubuğu, test satırı
src/screens/            7 ekran
```
