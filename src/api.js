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

/** GET /border-stats → RASFF sınırdan dönen biber sevkiyatları (yıllık, en çok çıkan maddeler) */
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

// ── Yapay zekâ (Claude) ──────────────────────────────────────
// Anahtar uygulamada DEĞİL: istekler bilgisayardaki yapay zekâ sunucusuna gider (server/, npm run ai).
// EXPO_PUBLIC_AI_URL=http://<bilgisayar IP>:8787  — tanımlı değilse yapay zekâ özellikleri kapalı görünür.
export const AI_URL = (process.env.EXPO_PUBLIC_AI_URL || '').replace(/\/+$/, '');
export const AI_ENABLED = !!AI_URL;
const AI_TOKEN = process.env.EXPO_PUBLIC_AI_TOKEN || '';

async function aiRequest(method, path, body, timeoutMs = 90000) {
  if (!AI_ENABLED) throw new Error('Yapay zekâ sunucusu tanımlı değil (EXPO_PUBLIC_AI_URL).');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${AI_URL}${path}`, {
      method,
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(AI_TOKEN ? { 'x-ai-token': AI_TOKEN } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error(e?.name === 'AbortError' ? 'Yanıt çok uzun sürdü, tekrar deneyin.' : 'Yapay zekâ sunucusuna ulaşılamadı.');
  } finally {
    clearTimeout(timer);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) throw new Error(data?.error || `Yapay zekâ sunucusu hatası (${res.status})`);
  return data;
}

/** GET /ai/health → { ok, model, veri_tarihi } */
export const aiHealth = () => aiRequest('GET', '/ai/health', null, 8000);

/** POST /ai/chat { messages:[{role,content}], context } → { reply, tools_used } */
export const aiChat = (messages, context) => aiRequest('POST', '/ai/chat', { messages, context });

/** POST /ai/test-yorum { test } → { ozet, maddeler:[{ad,yorum}], oneri, not_taslagi } */
export const aiTestYorum = (test) => aiRequest('POST', '/ai/test-yorum', { test });

/** POST /ai/etiket { image_base64, media_type, crops } → { okunan, eslesen, arama } */
export const aiEtiket = ({ image_base64, media_type, crops }) =>
  aiRequest('POST', '/ai/etiket', { image_base64, media_type, crops }, 120000);

/** POST /ai/alternatif { substance, crop, pest?, harvest_days? } → { zararlilar, adaylar } */
export const aiAlternatif = ({ substance, crop, pest, harvest_days }) =>
  aiRequest('POST', '/ai/alternatif', { substance, crop, pest, harvest_days });
