# Veri kaynakları

Uygulamanın okuduğu tablolar `src/mock/veri/` altında, `scripts/bku/build_table.mjs` ile buradaki dosyalardan kurulur.

| Dosya | İçerik | Kaynak | Tarih |
|---|---|---|---|
| `biber_tablo.json` | Sera biberi karar tablosu: 1.181 ruhsatlı kayıt, 258 yasaklı madde, 81 kalıntı sınırı, biberde izni biten 4 madde, sınırda çıkan 45 madde | T.C. Tarım ve Orman Bakanlığı BKÜ Veri Tabanı (bku.tarimorman.gov.tr) | 19.12.2026 |
| `1_sinirda_cikan_maddeler.csv` | Sınırdan dönen biber sevkiyatlarında çıkan 45 madde, sevkiyat sayısı, bugünkü durum, başka hangi sera ürününde ruhsatlı | RASFF + BKÜ (eşleştirme bizim hesabımız) | 2020 – 19.11.2026 |
| `2_sera_biberi_ruhsatli_secenekler.csv` | Zararlı başına ruhsatlı seçenekler | BKÜ | 19.12.2026 |
| `3_biber_tum_tavsiye_kayitlari.csv` | Biber için 1.328 tavsiye kaydının tamamı | BKÜ tavsiye araması | 19.12.2026 |
| `4_yasakli_aktif_maddeler_2026.csv` | 258 yasaklı aktif madde ve bitiş tarihleri | BKÜ, "2026 yılı itibari ile yasaklı aktif madde listesi" | 21.09.2026 |
| `5_biber_kalinti_sinirlari.csv` | Biber kalıntı sınırları, 5 sürüm | BKÜ MRL oranları | 19.12.2026 |
| `6_sinirdan_donen_partiler.csv` | 481 biber sevkiyatı ve o tarihteki madde durumu | RASFF (rasff.fruit-risk.com, **CC-BY-4.0**) + BKÜ | 2020 – 19.11.2026 |
| `../bku/domates_tavsiye.json`, `hiyar_tavsiye.json`, `patlican_tavsiye.json` | Domates, hıyar, patlıcan tavsiye kayıtları (sera + genel başlıklar) | BKÜ tavsiye araması, `scripts/bku/fetch_tavsiye.mjs` | dosyadaki `indirmeTarihi` |
| `../bku/mrl.json` | Dört ürün için güncel Türkiye kalıntı sınırları | BKÜ MRL oranları, `scripts/bku/fetch_mrl.mjs` | dosyadaki `indirmeTarihi` |

Notlar:

- BKÜ sitesi herkese açık, üyelik istemez; sayfada kullanım lisansı yazmaz. Kaynak gösterilerek kullanılır. Ticari kullanım için Bakanlığa sorulmalıdır.
- Site tek sorguda en çok 250 kayıt verir. Betik ruhsat grubuna ve zararlıya bölerek çeker; kalan boşluklar her dosyanın `eksikler` alanında yazar.
- Kalıntı sınırları Türkiye sınırlarıdır. AB sınırları farklı olabilir; kontrol edilmedi.
- "31/45" gibi sevkiyat eşleştirmeleri resmî istatistik değil, iki kaynağın bizim tarafımızdan eşleştirilmesidir.
- Veritabanı her gün değişebilir. Gösterim amaçlıdır; resmî karar için veritabanının güncel hali geçerlidir.
