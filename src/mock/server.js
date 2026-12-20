// Bellek içi sahte backend. src/api.js, EXPO_PUBLIC_API_URL tanımlı değilken
// istekleri buraya yönlendirir. Gerçek backend ile aynı uçları ve alan adlarını taklit eder.
import * as seed from './data';

const clone = (x) => JSON.parse(JSON.stringify(x));
const db = {
  farmers: clone(seed.farmers),
  pesticides: clone(seed.pesticides),
  tests: clone(seed.tests),
};
let seq = 100;
const nextId = (p) => `${p}${++seq}`;

const norm = (s) => (s || '').toLocaleLowerCase('tr-TR');
const farmerCrops = (f) => [...new Set(f.parcels.map((p) => p.crop))];
const pendingCount = (farmerId) =>
  db.tests.filter((t) => t.farmer_id === farmerId && !t.decision).length;

const withMeta = (f) => ({ ...clone(f), pending_tests: pendingCount(f.id) });

/**
 * CropCheck üretir. Gerçekte bu hesap backend'dedir; frontend sadece
 * cross_warning alanını gösterir. Burada ruhsat tablosundan hesaplanır.
 */
export function buildCropCheck(pesticide, farmer) {
  const crops = farmerCrops(farmer);
  const results = crops.map((crop) => {
    if (pesticide.banned) return { crop, status: 'banned' };
    const reg = pesticide.registrations.find((r) => r.crop === crop);
    return reg
      ? { crop, status: 'ok', phi_days: reg.phi_days }
      : { crop, status: 'not_registered' };
  });
  const hasOk = results.some((r) => r.status === 'ok');
  const hasNot = results.some((r) => r.status === 'not_registered');
  return {
    pesticide_id: pesticide.id,
    farmer_id: farmer.id,
    results,
    cross_warning: !pesticide.banned && hasOk && hasNot,
  };
}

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

  // /pesticides?farmer_id=
  if (seg[0] === 'pesticides' && method === 'GET') {
    const farmer = db.farmers.find((x) => x.id === query.farmer_id);
    // Her ilaç: Pesticide alanları + (çiftçi verildiyse) CropCheck'in results ve cross_warning alanları
    return db.pesticides.map((p) => {
      if (!farmer) return clone(p);
      const { results, cross_warning } = buildCropCheck(p, farmer);
      return { ...clone(p), farmer_id: farmer.id, results, cross_warning };
    });
  }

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
