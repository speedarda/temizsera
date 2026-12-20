// Tanıtım sitesi için uygulamadan ekran görüntüsü alır.
// Önce: npm run web (http://localhost:8081). Sonra: node site/tools/capture.mjs
// Chrome'u başsız açar, DevTools protokolüyle telefon boyutunda (390×844, 2x) gezinir, site/img/*.webp yazar.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_APP = process.env.APP_URL || 'http://localhost:8081';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'img');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9333;
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'sera-cap-'));
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--hide-scrollbars', '--lang=tr-TR', 'about:blank',
], { stdio: 'ignore' });

let ws, seq = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('Chrome açılmadı');
}

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + expr.slice(0, 80));
  return r.result.value;
};

// Metni tam eşleşen en içteki görünür öğenin ortası
const FIND = `(t, nth=0) => {
  const all = [...document.querySelectorAll('body *')].filter(e => {
    const s = (e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').trim();
    const own = e.children.length === 0 ? e.textContent.trim() : '';
    return s === t || own === t;
  }).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  const e = all[nth]; if (!e) return null;
  let r = e.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight - 120) { e.scrollIntoView({ block: 'center', behavior: 'instant' }); r = e.getBoundingClientRect(); }
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}`;

async function click(text, nth = 0) {
  const p = await evalJs(`(${FIND})(${JSON.stringify(text)}, ${nth})`);
  if (!p) throw new Error('Bulunamadı: ' + text);
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased'])
    await send('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
  await sleep(900);
}

async function scrollTo(text, offset = 0) {
  // Fare tekerleğiyle kaydır: hedef metin üstten `offset` px aşağıda kalana dek
  for (let i = 0; i < 6; i++) {
    const top = await evalJs(`(() => {
      const e = [...document.querySelectorAll('body *')].find(e => e.children.length === 0 && e.textContent.trim().startsWith(${JSON.stringify(text)}));
      return e ? e.getBoundingClientRect().top : null;
    })()`);
    if (top === null) throw new Error('Kaydırma hedefi yok: ' + text);
    const d = top - offset;
    if (Math.abs(d) < 4) break;
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 400, deltaX: 0, deltaY: d });
    await sleep(500);
  }
  await sleep(300);
}

async function scrollTop() {
  await evalJs(`document.querySelectorAll('body *').forEach(s => { if (s.scrollTop > 0) s.scrollTop = 0; })`);
  await sleep(400);
}

async function type(text) {
  await send('Input.insertText', { text });
  await sleep(900);
}

// Sayfada bir metin görünene (ya da kaybolana) dek bekle
async function waitText(text, { gone = false, ms = 90000 } = {}) {
  for (let t = 0; t < ms; t += 500) {
    const has = await evalJs(`document.body.innerText.includes(${JSON.stringify(text)})`);
    if (has !== gone) return;
    await sleep(500);
  }
  throw new Error('Beklenen metin gelmedi: ' + text);
}

async function shot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 88 });
  writeFileSync(join(OUT, name + '.webp'), Buffer.from(data, 'base64'));
  console.log('✓', name);
}


async function load() {
  await send('Page.navigate', { url: URL_APP });
  // İlk derleme uzun sürebilir: sekme çubuğu görünene dek bekle
  for (let i = 0; i < 120; i++) {
    await sleep(500);
    if (await evalJs(`!!document.querySelector('[aria-label="Raporlar"]') && document.body.innerText.includes('Çiftçi A. K.')`).catch(() => false)) break;
  }
  await sleep(1200);
  await evalJs('document.fonts.ready.then(() => true)');
  }

async function main() {
  ws = new WebSocket(await connect());
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      const { res, rej } = pending.get(d.id);
      pending.delete(d.id);
      d.error ? rej(new Error(d.error.message)) : res(d.result);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });


  if (process.argv.includes('--yalniz-ai')) return aiShots();
  // 1. Çiftçiler
  await load();
  await shot('ciftciler');

  // 2. Çiftçi detayı
  await click('Çiftçi A. K.');
  await shot('ciftci-detay');

  // 3. İlaçlar: çapraz uyarı
  await load();
  await click('İlaçlar');
  await click('formetanate');
  await scrollTop();
  await shot('ilaclar-capraz');

  // 4. İlaçlar: hasada gün kontrolü
  await load();
  await click('İlaçlar');
  await click('Etken madde ya da ticari ad');
  await type('abamectin');
  await click('12');
  await scrollTo('Hasada kaç gün', 150);
  await shot('ilaclar-gun');

  // 5. İlaçlar: ticari ad araması
  await load();
  await click('İlaçlar');
  await click('Etken madde ya da ticari ad');
  await type('SPINTOR 240 SC');
  await click('spinosad');
  await scrollTo('Tüm zararlılar', 88);
  await shot('ilaclar-arama');

  // 6. Testler listesi
  await load();
  await click('Testler');
  await shot('testler');

  // 7. Test detayı (biber, pyridaben sınır üstü)
  await click('Biber · Numune 19 Ara 2026');
  await scrollTo('Bulunan maddeler', 12);
  await shot('test-detay');

  // 8. Raporlar
  await load();
  await click('Raporlar');
  await sleep(1200);
  await shot('raporlar');
  await scrollTo('Sınırdan dönen biber sevkiyatları', 12);
  await shot('raporlar-sinir');

  // 9. Yeni çiftçi
  await load();
  await evalJs(`(() => { const e = document.querySelector('[aria-label="Yeni çiftçi"]'); return !!e; })()`);
  await click('Yeni çiftçi');
  await shot('yeni-ciftci');

  if (process.argv.includes('--ai')) await aiShots();
}

async function aiShots() {
  // ── Yapay zekâ ekranları (çalışan yapay zekâ sunucusu ve anahtar gerekir; gerçek Claude çağrısı yapar) ──
  // 10. Asistan: çiftçi bağlamıyla soru
  await load();
  await click('Çiftçi A. K.');
  await click('Asistan');
  await click('Biber için trips var, hasada 5 gün kaldı. Ne kullanılabilir?');
  await waitText('Yazıyor…', { gone: true });
  await sleep(800);
  await scrollTo('Biber için trips var', 120);
  await shot('ai-asistan');

  // 11. Test detayı: yapay zekâ yorumu
  await load();
  await click('Testler');
  await click('Biber · Numune 19 Ara 2026');
  await click('Yorum al');
  await waitText('Notu kullan');
  await sleep(500);
  await scrollTo('Yapay zekâ yorumu', 24);
  await shot('ai-test-yorum');

  // 12. İlaçlar: alternatif öneri
  await load();
  await click('İlaçlar');
  await click('formetanate');
  await click('Biber için alternatif öner');
  await waitText('Biber için seçenekler');
  await sleep(500);
  await scrollTo('Biber için seçenekler', 130);
  await shot('ai-alternatif');

  // 13. İlaçlar: etiketten oku kartı (seçim ekranı)
  await load();
  await click('İlaçlar');
  await click('Etiketten oku');
  await scrollTo('Seçili çiftçi', 0);
  await shot('ai-etiket');
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => { try { ws?.close(); } catch {} chrome.kill(); });
