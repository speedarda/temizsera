// ─────────────────────────────────────────────────────────────
// TÜM VERİ ÇAĞRILARI BU DOSYADADIR.
//
// EXPO_PUBLIC_API_URL tanımlı değilse istekler bellek içi mock
// sunucuya (src/mock/server.js) gider. Backend hazır olunca:
//   EXPO_PUBLIC_API_URL=https://api.ornek.com  (bkz. .env.example)
// Uygulamanın başka hiçbir dosyası değişmez.
// ─────────────────────────────────────────────────────────────
import { mockRequest } from './mock/server';

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');
export const USE_MOCK = !BASE_URL;

// Oturum açma eklenince token burada set edilir.
let authToken = null;
export const setAuthToken = (t) => {
  authToken = t;
};

const qs = (query) => {
  const parts = Object.entries(query || {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

async function request(method, path, { query, body } = {}) {
  if (USE_MOCK) return mockRequest(method, path, query, body);

  const res = await fetch(`${BASE_URL}${path}${qs(query)}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    let msg = `Sunucu hatası (${res.status})`;
    try {
      const j = await res.json();
      msg = j.message || j.error || msg;
    } catch {}
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

// ── Çiftçiler ────────────────────────────────────────────────
/** GET /farmers?search=&crop=&pending=  → Farmer[] (+ pending_tests) */
export const getFarmers = ({ search, crop, pending } = {}) =>
  request('GET', '/farmers', { query: { search, crop, pending: pending ? 'true' : undefined } });

/** GET /farmers/:id → Farmer */
export const getFarmer = (id) => request('GET', `/farmers/${encodeURIComponent(id)}`);

/** POST /farmers  { name, district, cks_no?, parcels: [{ type, area_da, crop }] } → Farmer */
export const createFarmer = (farmer) => request('POST', '/farmers', { body: farmer });

// ── İlaçlar ──────────────────────────────────────────────────
/**
 * GET /pesticides?farmer_id=&pest=&search=&harvest_days=&status=all|ok|warn|banned
 * → (Pesticide & { results: CropCheck.results, cross_warning: bool, ...ek alanlar })[]
 * results[]: { crop, status: ok|not_registered|banned, phi_days?, phi_fits?, missing_days? }
 * Çapraz uyarı ve hasada kalan gün kontrolü backend'de hesaplanır; frontend yalnızca gösterir.
 */
export const getPesticides = ({ farmer_id, pest, search, harvest_days, status } = {}) =>
  request('GET', '/pesticides', { query: { farmer_id, pest, search, harvest_days, status } });

/** GET /pests → [{ key, label }] ana zararlı grupları */
export const getPests = () => request('GET', '/pests');

/** GET /border-stats → RASFF sınırdan dönen biber partileri (yıllık, en çok çıkan maddeler) */
export const getBorderStats = () => request('GET', '/border-stats');

/** GET /data-info → { date, crops, counts } ruhsat verisinin tarihi */
export const getDataInfo = () => request('GET', '/data-info');

// ── Testler ──────────────────────────────────────────────────
/** GET /tests?status=pending|decided&farmer_id= → LabTest[] */
export const getTests = ({ status, farmer_id } = {}) =>
  request('GET', '/tests', { query: { status, farmer_id } });

/** GET /tests/:id → LabTest */
export const getTest = (id) => request('GET', `/tests/${encodeURIComponent(id)}`);

/** POST /tests/:id/decision { value: "dur"|"bekle"|"uygula", note } → Decision */
export const saveDecision = (id, { value, note }) =>
  request('POST', `/tests/${encodeURIComponent(id)}/decision`, { body: { value, note } });

// ── Raporlar ─────────────────────────────────────────────────
/** GET /reports?period=week|month|season → Report */
export const getReport = (period) => request('GET', '/reports', { query: { period } });

/** POST /reports/send { period, to } */
export const sendReport = ({ period, to }) =>
  request('POST', '/reports/send', { body: { period, to } });

export const REPORT_RECIPIENT = { id: 'kalite-mudurlugu', label: 'Kalite Müdürlüğü' };
