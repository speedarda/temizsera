// TemizSera yapay zekâ sunucusu.
// Çalıştır: npm run ai   (kökten)  ya da  cd server && npm start
// Anahtar: server/.env içinde ANTHROPIC_API_KEY (ya da `ant auth login`). Uygulamaya hiçbir zaman girmez.
import { createServer } from 'node:http';
import { MODEL, K, sohbet, testYorumu, etiketOku, alternatifOner, hataMesaji } from './ai.mjs';

const PORT = Number(process.env.AI_PORT || 8787);
const TOKEN = process.env.AI_TOKEN || ''; // doluysa istemci x-ai-token başlığıyla göndermeli
const ORIGINS = (process.env.AI_CORS || 'http://localhost:8081,http://localhost:19006').split(',').map((s) => s.trim());
const MAX_BODY = 6 * 1024 * 1024;
const LIMIT_PER_MIN = Number(process.env.AI_RATE || 20);

const hits = new Map(); // ip → zaman damgaları
function oranAsildi(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > LIMIT_PER_MIN;
}

function cors(req, res) {
  const o = req.headers.origin;
  if (o && ORIGINS.includes(o)) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, x-ai-token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function govdeOku(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('İstek çok büyük (en çok 6 MB).'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(Object.assign(new Error('Geçersiz JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const ROUTES = {
  '/ai/chat': sohbet,
  '/ai/test-yorum': testYorumu,
  '/ai/etiket': etiketOku,
  '/ai/alternatif': alternatifOner,
};

const server = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const url = new URL(req.url, 'http://x');

  if (req.method === 'GET' && url.pathname === '/ai/health') {
    const anahtar = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE);
    return json(res, 200, { ok: true, model: MODEL, veri_tarihi: K.VERI_TARIHI, anahtar_ortamda: anahtar });
  }

  const handler = req.method === 'POST' && ROUTES[url.pathname];
  if (!handler) return json(res, 404, { error: 'Bulunamadı' });
  if (TOKEN && req.headers['x-ai-token'] !== TOKEN) return json(res, 401, { error: 'Yetkisiz' });
  if (oranAsildi(req.socket.remoteAddress || '?')) return json(res, 429, { error: 'Çok fazla istek. Bir dakika sonra deneyin.' });

  const t0 = Date.now();
  try {
    const body = await govdeOku(req);
    const out = await handler(body);
    console.log(`${new Date().toISOString().slice(11, 19)} ${url.pathname} ${Date.now() - t0}ms`);
    json(res, 200, out);
  } catch (e) {
    const govdeHatasi = e?.status === 413 || e?.message === 'Geçersiz JSON';
    const { status, error } = govdeHatasi ? { status: e.status, error: e.message } : hataMesaji(e);
    console.error(`${url.pathname} hata:`, e?.message || e);
    json(res, status, { error });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TemizSera yapay zekâ sunucusu: http://0.0.0.0:${PORT}  (model ${MODEL}, veri ${K.VERI_TARIHI})`);
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN)
    console.log('Not: ANTHROPIC_API_KEY tanımlı değil. server/.env dosyasına yazın ya da `ant auth login` ile oturum açın.');
});
