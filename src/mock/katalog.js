// Gerçek BKÜ tablosundan ilaç kataloğu (mock backend). Mantık katalog_kur.mjs içinde.
// Gerçek backend bu hesapları sunucuda yapar; frontend yalnızca sonucu gösterir.
import TABLO from './veri/tablo.json';
import { katalogKur } from './katalog_kur.mjs';

const K = katalogKur(TABLO);
export const { CROPS, VERI_TARIHI, PESTS, listPesticides, findingMeta, veriBilgisi, alternatifler, cozAd } = K;
