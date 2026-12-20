// Biber, domates, hıyar ve patlıcan için güncel Türkiye kalıntı sınırlarını (MRL) çeker.
// Kullanım: node scripts/bku/fetch_mrl.mjs   →  data/bku/mrl.json
// Arama kutusu domates ve patlıcanı adla bulamıyor. Bu yüzden boş aramayla tüm liste
// alınır (sunucu bu uçta 250 sınırı uygulamıyor) ve ürün koduyla süzülür.
import fs from 'node:fs';
import path from 'node:path';
import { Bku } from './bku_client.mjs';

const PRODUCTS = { biber: '0231020', domates: '0231010', hiyar: '0232010', patlican: '0231030' };
const COLS = ['mrlUrunAdi', 'mrlAktifMaddeAdi', 'mrlOrani', 'durumu', 'tarih', 'aciklama', 'id'];
const b = new Bku();
const html = await (await b.req('/MRLOrani/Index')).text();
const token = /name="__RequestVerificationToken" type="hidden" value="([^"]+)"/.exec(html)[1];

async function allRows() {
  const body = new URLSearchParams({ __RequestVerificationToken: token });
  const param1 = await (await b.req('/MRLOrani/Index', {
    method: 'POST',
    headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })).text();
  const rows = [];
  let total = Infinity;
  for (let start = 0; start < total; start += 100) {
    // En yeni tarih önce: güncel sürüm 250 sınırının içinde kalır
    const q = new URLSearchParams({ draw: '1', start: String(start), length: '100', 'order[0][column]': '4', 'order[0][dir]': 'desc', 'search[value]': '', 'search[regex]': 'false', param1 });
    COLS.forEach((c, i) => {
      q.set(`columns[${i}][data]`, c); q.set(`columns[${i}][name]`, ''); q.set(`columns[${i}][searchable]`, 'true');
      q.set(`columns[${i}][orderable]`, 'true'); q.set(`columns[${i}][search][value]`, ''); q.set(`columns[${i}][search][regex]`, 'false');
    });
    const j = await (await b.req(`/MrlOrani/MrlOranGetir?${q}`, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json();
    total = j.recordsFiltered;
    rows.push(...j.data);
    if (!j.data.length) break;
  }
  return rows;
}

const out = { kaynak: 'T.C. Tarım ve Orman Bakanlığı BKÜ Veri Tabanı, MRL oranları, https://bku.tarimorman.gov.tr/MRLOrani/Index', indirmeTarihi: new Date().toISOString().slice(0, 10), urunler: {} };
const ALL = await allRows();
console.log(`Toplam ${ALL.length} MRL satırı`);
for (const [crop, code] of Object.entries(PRODUCTS)) {
  const rows = ALL.filter((r) => new RegExp(`-${code}$`).test(r.mrlUrunAdi || ''));
  const names = [...new Set(rows.map((r) => r.mrlUrunAdi))];
  const current = rows.filter((r) => r.durumu === 'Ruhsatlı');
  out.urunler[crop] = {
    urunAdi: names.join(', '),
    sinirlar: current.map((r) => ({ ad: r.mrlAktifMaddeAdi, sinir: r.mrlOrani, tarih: (r.tarih || '').slice(0, 10), not: (r.aciklama || '').replace(/<[^>]*>/g, '').trim() })),
  };
  console.log(`${crop}: ${names.join(', ')} → ${rows.length} satır, güncel ${current.length}`);
}
fs.mkdirSync('data/bku', { recursive: true });
fs.writeFileSync(path.resolve('data/bku/mrl.json'), JSON.stringify(out, null, 1));
