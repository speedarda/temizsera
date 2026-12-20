// Bellek içi sahte backend. src/api.js, EXPO_PUBLIC_API_URL tanımlı değilken
// istekleri buraya yönlendirir. Gerçek backend ile aynı uçları ve alan adlarını taklit eder.
import * as seed from './data';
import { listPesticides, findingMeta, PESTS, veriBilgisi, CROPS as DATA_CROPS } from './katalog';
import SINIR from './veri/sinir.json';

const clone = (x) => JSON.parse(JSON.stringify(x));
// Demo test bulgularının yasal sınırı ve durumu gerçek tablodan türetilir (değerler örnektir)
const withRealLimits = (t) => ({
  ...t,
  findings: t.findings.map((f) => ({ ...f, ...findingMeta(f.substance, t.crop, f.value_mgkg) })),
});
const db = {
  farmers: clone(seed.farmers),
  tests: clone(seed.tests).map(withRealLimits),
};
let seq = 100;
const nextId = (p) => `${p}${++seq}`;

const norm = (s) => (s || '').toLocaleLowerCase('tr-TR');
const farmerCrops = (f) => [...new Set(f.parcels.map((p) => p.crop))];
const pendingCount = (farmerId) =>
  db.tests.filter((t) => t.farmer_id === farmerId && !t.decision).length;

const withMeta = (f) => ({ ...clone(f), pending_tests: pendingCount(f.id) });

function periodStart(period) {
  const now = Date.now();
  if (period === 'week') return now - 7 * 864e5;
  if (period === 'month') return now - 30 * 864e5;
  return now - 120 * 864e5; // sezon
}

const WARN = ['above', 'not_registered', 'banned'];

function buildReport(period) {
  const from = periodStart(period);
  const tests = db.tests.filter((t) => new Date(t.sampled_at).getTime() >= from);
  const decisions = { dur: 0, bekle: 0, uygula: 0 };
  const counts = {};
  let warnings = 0;
  tests.forEach((t) => {
    if (t.decision) decisions[t.decision.value] += 1;
    t.findings.forEach((f) => {
      if (WARN.includes(f.status)) {
        warnings += 1;
        counts[f.substance] = (counts[f.substance] || 0) + 1;
      }
    });
  });
  const top_warned = Object.entries(counts)
    .map(([substance, count]) => ({ substance, count }))
    .sort((a, b) => b.count - a.count || a.substance.localeCompare(b.substance))
    .slice(0, 5);
  return {
    period,
    farmers: db.farmers.length,
    tests: tests.length,
    decisions,
    warnings,
    top_warned,
  };
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** method + path + query + body → JSON (gerçek API ile aynı sözleşme) */
export async function mockRequest(method, path, query = {}, body) {
  await new Promise((r) => setTimeout(r, 120)); // ağ gecikmesi taklidi
  const seg = path.replace(/^\/+|\/+$/g, '').split('/');

  // /farmers
  if (seg[0] === 'farmers') {
    if (method === 'GET' && seg.length === 1) {
      const q = norm(query.search);
      let list = db.farmers.filter((f) => {
        if (q && !norm(`${f.name} ${f.district} ${f.cks_no || ''}`).includes(q)) return false;
        if (query.crop && !f.parcels.some((p) => p.crop === query.crop)) return false;
        if (String(query.pending) === 'true' && pendingCount(f.id) === 0) return false;
        return true;
      });
      return list.map(withMeta);
    }
    if (method === 'GET' && seg.length === 2) {
      const f = db.farmers.find((x) => x.id === seg[1]);
      if (!f) throw new HttpError(404, 'Çiftçi bulunamadı');
      return withMeta(f);
    }
    if (method === 'POST' && seg.length === 1) {
      const id = nextId('f');
      const farmer = {
        id,
        name: body.name.trim(),
        district: body.district.trim(),
        ...(body.cks_no ? { cks_no: body.cks_no.trim() } : {}),
        parcels: (body.parcels || []).map((p) => ({
          id: nextId('p'),
          farmer_id: id,
          type: p.type,
          area_da: Number(p.area_da),
          crop: p.crop,
        })),
      };
      db.farmers.unshift(farmer);
      return withMeta(farmer);
    }
  }

  // /pesticides?farmer_id=&pest=&search=&harvest_days=&status=
  // Her ilaç: Pesticide alanları + çiftçinin her ürünü için results[] + cross_warning.
  // Çapraz uyarı ve gün kontrolü burada (backend) hesaplanır.
  if (seg[0] === 'pesticides' && method === 'GET') {
    const farmer = db.farmers.find((x) => x.id === query.farmer_id);
    const hd = query.harvest_days === undefined || query.harvest_days === '' ? NaN : Number(query.harvest_days);
    const list = listPesticides({
      crops: farmer ? farmerCrops(farmer).filter((c) => DATA_CROPS.includes(c)) : null,
      pest: query.pest || null,
      search: query.search || '',
      harvestDays: hd,
      status: query.status || 'all',
    });
    return farmer ? list.map((p) => ({ ...p, farmer_id: farmer.id })) : list;
  }

  // /pests → ana zararlı grupları (filtre hapları)
  if (seg[0] === 'pests' && method === 'GET') return PESTS.map(({ key, label }) => ({ key, label }));

  // /border-stats → RASFF sınırdan dönen biber sevkiyatları
  if (seg[0] === 'border-stats' && method === 'GET') return clone(SINIR);

  // /data-info → veri tarihi ve kayıt sayıları
  if (seg[0] === 'data-info' && method === 'GET') return veriBilgisi();

  // /tests
  if (seg[0] === 'tests') {
    if (method === 'GET' && seg.length === 1) {
      let list = db.tests;
      if (query.status === 'pending') list = list.filter((t) => !t.decision);
      if (query.status === 'decided') list = list.filter((t) => t.decision);
      if (query.farmer_id) list = list.filter((t) => t.farmer_id === query.farmer_id);
      return clone(list).sort((a, b) => b.sampled_at.localeCompare(a.sampled_at));
    }
    if (method === 'GET' && seg.length === 2) {
      const t = db.tests.find((x) => x.id === seg[1]);
      if (!t) throw new HttpError(404, 'Test bulunamadı');
      return clone(t);
    }
    if (method === 'POST' && seg[2] === 'decision') {
      const t = db.tests.find((x) => x.id === seg[1]);
      if (!t) throw new HttpError(404, 'Test bulunamadı');
      if (!['dur', 'bekle', 'uygula'].includes(body.value)) throw new HttpError(400, 'Geçersiz karar');
      t.decision = {
        test_id: t.id,
        value: body.value,
        note: body.note || '',
        engineer_id: 'muh-01',
        decided_at: new Date().toISOString(),
      };
      return clone(t.decision);
    }
  }

  // /reports
  if (seg[0] === 'reports') {
    if (method === 'GET' && seg.length === 1) return buildReport(query.period || 'week');
    if (method === 'POST' && seg[1] === 'send') {
      return { ok: true, period: body.period, to: body.to, sent_at: new Date().toISOString() };
    }
  }

  throw new HttpError(404, `Mock uç yok: ${method} ${path}`);
}
