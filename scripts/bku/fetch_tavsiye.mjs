// Domates, hıyar ve patlıcan için BKÜ tavsiye kayıtlarını çeker.
// Kullanım: node scripts/bku/fetch_tavsiye.mjs [domates hiyar patlican]
// Çıktı: data/bku/<urun>_tavsiye.json
// Sunucu tek sorguda en çok 250 kayıt verir. Bu yüzden önce ruhsat grubuna,
// kesilen gruplarda zararlıya bölünür; kayıtlar kayıt numarasıyla birleştirilir.
import fs from 'node:fs';
import path from 'node:path';
import { Bku, normalize } from './bku_client.mjs';

const PLANTS = {
  domates: [10550, 10547, 10552], // DOMATES (Sera), DOMATES, DOMATES (tarla, sera)
  hiyar: [10589, 10587, 10591], // HIYAR (Sera), HIYAR, HIYAR (Tarla, Sera)
  patlican: [10711, 10709], // PATLICAN (Sera), PATLICAN
};
const OUT = path.resolve('data/bku');
fs.mkdirSync(OUT, { recursive: true });

const b = await new Bku().init();
const zCache = new Map();
async function pestKeywordId(name) {
  if (zCache.has(name)) return zCache.get(name);
  const tries = [name, name.replace(/\s*\(.*$/, ''), (/\(([^)]+)\)/.exec(name) || [])[1]].filter((x) => x && x.length >= 2);
  let id = null;
  for (const q of tries) {
    const res = await b.keyword(q.slice(0, 60));
    const hit = res.find((r) => r.text === `Zararlı Organizma: ${name}`);
    if (hit) { id = Number(hit.id); break; }
  }
  zCache.set(name, id);
  return id;
}

const crops = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLANTS);
for (const crop of crops) {
  const all = new Map();
  const add = (rows) => rows.forEach((r) => all.set(r.id, r));
  const gaps = [];
  for (const plant of PLANTS[crop]) {
    const pests = new Set();
    for (const g of b.groups) {
      const r = await b.search([plant], g.id);
      add(r.rows);
      r.rows.forEach((x) => x.zararliBirlesikAdi && pests.add(x.zararliBirlesikAdi));
      if (r.capped) {
        // Kesilen grup: zararlı adına göre tersten de sırala, görünmeyen zararlıları yakala
        const r2 = await b.search([plant], g.id, { orderCol: 1, dir: 'desc' });
        add(r2.rows);
        r2.rows.forEach((x) => x.zararliBirlesikAdi && pests.add(x.zararliBirlesikAdi));
        const r3 = await b.search([plant], g.id, { orderCol: 2, dir: 'desc' });
        add(r3.rows);
        r3.rows.forEach((x) => x.zararliBirlesikAdi && pests.add(x.zararliBirlesikAdi));
        process.stdout.write(`  ${crop} ${plant} ${g.ad}: kesildi, zararlıya bölünecek\n`);
        g.capped = (g.capped || 0) + 1;
      }
    }
    // Zararlı bazında tam liste (tüm gruplar)
    for (const name of pests) {
      const zid = await pestKeywordId(name);
      if (!zid) { gaps.push(`${plant}: "${name}" anahtar kimliği bulunamadı`); continue; }
      const r = await b.search([plant, zid], -1);
      add(r.rows);
      if (r.capped) {
        // Zararlı da kesildiyse: zararlı + ruhsat grubu
        let stillCapped = false;
        for (const g of b.groups) {
          const rg = await b.search([plant, zid], g.id);
          add(rg.rows);
          if (rg.capped) stillCapped = true;
        }
        if (stillCapped) gaps.push(`${plant}: "${name}" grup bazında da 250 kayıtta kesildi`);
      }
    }
    console.log(`${crop} ${plant}: toplam ${all.size} kayıt, ${pests.size} zararlı`);
  }
  const rows = [...all.values()].map(normalize).sort((a, b) => a.zararli.localeCompare(b.zararli, 'tr') || a.etken_madde.localeCompare(b.etken_madde, 'tr'));
  const out = { kaynak: 'T.C. Tarım ve Orman Bakanlığı BKÜ Veri Tabanı, https://bku.tarimorman.gov.tr/Kullanim/TavsiyeArama', urun: crop, indirmeTarihi: new Date().toISOString().slice(0, 10), bitkiKimlikleri: PLANTS[crop], eksikler: gaps, kayitlar: rows };
  fs.writeFileSync(path.join(OUT, `${crop}_tavsiye.json`), JSON.stringify(out, null, 1));
  console.log(`>> ${crop}: ${rows.length} kayıt yazıldı, ${gaps.length} eksik not`);
}
