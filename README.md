# TemizSera

Zincir market ve ihracatçı firmaların ziraat mühendisleri için sera sebzesi ilaç kontrol uygulaması.
Amaç: çiftçi doğru ilacı kullansın, ürün en yüksek verimle ve **kalıntısız** alınsın.

**Expo SDK 58 · React Native · react-native-svg · lucide-react-native · Manrope**
iOS, Android ve web'de aynı koddan çalışır. Web'de geniş ekranda 390×844 telefon çerçevesinde açılır.

## Ekranlar

| Sekme | İçerik |
|---|---|
| **Çiftçiler** (açılış) | Arama, ürün/karar filtreleri, 3 sayı kartı, çiftçi kartları → detay (parseller, ilaç kontrolü, testler) |
| **+ Yeni çiftçi** | Ad, ilçe, ÇKS (isteğe bağlı), parseller (sera/tarla, dekar, ürün). Birden çok üründe bilgi notu |
| **İlaçlar** | Gerçek Bakanlık verisi. Seçili çiftçinin her ürünü için ayrı ruhsat rozeti, hasada kalan gün, yasaklılar, **çapraz uyarı**. Etken madde / ticari ad araması, zararlı filtresi, "Hasada kaç gün var?" kontrolü, sınırda kaç sevkiyatta çıktığı |
| **Testler** | Karar bekleyenler üstte. Madde bazında değer / yasal sınır çubuğu. Mühendis kararı: Dur / Bekle / Uygula + not |
| **Raporlar** | Bu hafta / Bu ay / Sezon. Karar dağılımı, çiftçi, test, uyarı sayıları, en çok uyarı veren ilaçlar, sınırdan dönen biber sevkiyatları (RASFF 2020–2026), PDF, yöneticiye gönder |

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
Sınırdan dönen sevkiyat sayıları **RASFF** biber kayıtlarıdır (rasff.fruit-risk.com, CC-BY-4.0). Ayrıntı: [data/kaynak/README.md](data/kaynak/README.md).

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
AB sınırları kontrol edilmedi. "Sınırda N sevkiyatta çıktı" ve 2026'daki 31/45 eşleştirmesi bizim hesabımızdır, resmî istatistik değildir.

## Yapay zekâ (Claude)

Uygulamada bir asistan ve üç yapay zekâ önerisi var:

| Nerede | Ne yapar |
|---|---|
| Her ekranın başında **Asistan** | Sohbet. O ekrandaki çiftçiyi, testi ya da ilacı bilir. Ruhsat, hasada kalan gün ve sınır bilgisini karar motorundan araçla okur. |
| Test detayı → **Yorum al** | Sonucu kısaca açıklar, Dur/Bekle/Uygula önerir, karar notu için taslak yazar ("Notu kullan"). |
| İlaçlar → kamera düğmesi | İlaç şişesinin etiketinden ticari adı ve etken maddeyi okur; ruhsatı tablodan kontrol eder. |
| İlaçlar → satırı açınca **alternatif öner** | Ruhsatsız ya da hasada yetişmeyen ilaç için aynı zararlıya o üründe ruhsatlı seçenekleri listeler, her birine kısa gerekçe yazar. |

**Yapay zekâ ruhsat kararı vermez.** Seçenekleri ve ruhsat durumunu karar motoru (`src/mock/katalog_kur.mjs`) belirler; Claude okur, açıklar ve yazar. Kararı mühendis verir.

Claude API anahtarı uygulamaya girmez; bilgisayarda çalışan küçük bir sunucuda durur (`server/`):

```bash
npm run ai:kur                       # sunucunun bağımlılığı (@anthropic-ai/sdk)
cp server/.env.example server/.env   # ANTHROPIC_API_KEY=... yazın  (ya da: ant auth login)
npm run ai                           # http://0.0.0.0:8787
```

Uygulamanın kökündeki `.env` dosyasına sunucu adresini yazın, sonra Expo'yu yeniden başlatın:

```bash
EXPO_PUBLIC_AI_URL=http://<bilgisayarın ağ adresi>:8787   # telefon aynı ağda olmalı; web'de localhost da olur
```

Adres yoksa yapay zekâ özellikleri kapalı görünür, uygulamanın geri kalanı aynen çalışır.

| Uç | Girdi → çıktı |
|---|---|
| `GET /ai/health` | → `{ ok, model, veri_tarihi }` |
| `POST /ai/chat` | `{ messages, context }` → `{ reply, tools_used }` |
| `POST /ai/test-yorum` | `{ test }` → `{ ozet, maddeler, oneri, not_taslagi }` |
| `POST /ai/etiket` | `{ image_base64, media_type, crops }` → `{ okunan, eslesen, arama }` |
| `POST /ai/alternatif` | `{ substance, crop, pest?, harvest_days? }` → `{ zararlilar, adaylar }` |

Model `claude-opus-5-5` (Messages API). Sohbette karar motoru dört araçla kullanılır: `ilac_ara`, `ilac_kontrol`, `kalinti_siniri`, `alternatifler`.
Ret durumunda sunucu tarafı yedek model (`fallbacks: "default"`) açıktır. Sistem istemi ve araçlar önbelleğe alınır.
Sunucuda IP başına dakikada 20 istek sınırı vardır. İsteğe bağlı `AI_TOKEN` ile korunabilir; ayarlar `server/.env.example` içinde.

## Tanıtım sitesi

`site/` klasörü tek sayfalık, derleme gerektirmeyen statik bir tanıtım sitesidir (HTML + `img/`).
Vercel'de yeni proje açıp **Root Directory** olarak `site` seçmek yeterlidir (Framework Preset: Other, build komutu yok).
Ekran görüntülerini yenilemek için: `npm run web` açıkken `node site/tools/capture.mjs`
(yapay zekâ ekranları için `--ai`; bu gerçek Claude çağrısı yapar).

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
GET  /border-stats                       (RASFF: yıllık dönen sevkiyat, en çok çıkan maddeler)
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
  biber sevkiyatı), `mrl_mgkg` (ürün bazında Türkiye kalıntı sınırı), `ended_on` (üründe izninin bittiği tarih),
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
server/                 yapay zekâ sunucusu (Claude API anahtarı burada)
site/                   tanıtım sitesi (Vercel)
data/                   ham kaynak dosyalar
src/theme.js            sabit tasarım dili (renk, yazı, köşe)
src/components/         ortak UI, yüzen sekme çubuğu, test satırı
src/screens/            7 ekran
```
