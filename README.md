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
| **İlaçlar** | Seçili çiftçinin her ürünü için ayrı ruhsat rozeti, hasada kalan gün, yasaklılar, **çapraz uyarı** |
| **Testler** | Karar bekleyenler üstte. Madde bazında değer / yasal sınır çubuğu. Mühendis kararı: Dur / Bekle / Uygula + not |
| **Raporlar** | Bu hafta / Bu ay / Sezon. Karar dağılımı, çiftçi, test, uyarı sayıları, en çok uyarı veren ilaçlar, PDF, yöneticiye gönder |

Karar her zaman mühendisindir; sistem yalnızca veriyi gösterir.

## Çalıştırma

```bash
npm install
npm start          # QR kodu Expo Go ile okutun (iOS/Android)
npm run web        # tarayıcıda http://localhost:8081
```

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
GET  /pesticides?farmer_id=              (her ilaç + results[] + cross_warning)
GET  /tests?status=pending|decided       GET  /tests/:id
POST /tests/:id/decision   { value, note }
GET  /reports?period=week|month|season   POST /reports/send  { period, to }
```

Alan adları şartnamedeki gibidir (`Farmer`, `Parcel`, `Pesticide`, `CropCheck`, `LabTest`, `Decision`, `Report`).
Mock'ta şartnameye eklenen iki küçük şey var, backend'in de sağlaması önerilir:

- `GET /farmers` yanıtında her çiftçide `pending_tests` (karar bekleyen test sayısı — "Karar bekliyor" noktası için)
- `GET /tests?farmer_id=` (çiftçi detayındaki test listesi için)

**Çapraz uyarıyı frontend hesaplamaz**; backend'in `cross_warning` alanını gösterir. Mock'ta bu değer
`buildCropCheck()` ile ruhsat tablosundan hesaplanır.

## Demo verisi

Gerçek kişi adı yoktur ("Çiftçi A. K. · Kumluca"). Değerler ve ruhsat bilgileri **örnektir**.

- Çiftçi A. K.: biber + domates. formetanate ve pirimiphos-methyl domateste ruhsatlı, biberde değil → çapraz uyarı.
  spinosad ikisinde de uygun (biberde hasada 3 gün). chlorpyrifos-methyl yasaklı.
- Biber testi: spinosad 0,12 / 0,6 · pyridaben 0,41 / 0,3 · formetanate tespit (biberde ruhsatsız).

## Klasör yapısı

```
App.js                  gezinme (sekme + yığın), yazı tipi, web telefon çerçevesi
src/api.js              TÜM veri çağrıları
src/mock/               demo verisi + sahte backend
src/theme.js            sabit tasarım dili (renk, yazı, köşe)
src/components/         ortak UI, yüzen sekme çubuğu, test satırı
src/screens/            7 ekran
```
