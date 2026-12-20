// BKÜ (bku.tarimorman.gov.tr) herkese açık tavsiye araması için küçük istemci.
// Bağımlılık yok (Node 18+ fetch). Kibar hız: istekler arası bekleme.
const BASE = 'https://bku.tarimorman.gov.tr';
const UA = 'Mozilla/5.0 (veri-cekme; egitim amacli)';
const COLS = ['bitkiBirlesikAdi', 'zararliBirlesikAdi', 'aktifMaddeAdi', 'ruhsatBirlesikAdi', 'ruhsatGrubu', 'dozu', 'ilacHasatArasiSure', 'tavsiyeTarihi', 'isMrlOraniVar', 'id'];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Bku {
  constructor({ delay = 900 } = {}) {
    this.cookies = new Map();
    this.delay = delay;
    this.token = null;
  }
  cookieHeader() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  }
  keep(res) {
    const list = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of list) {
      const [kv] = c.split(';');
      const i = kv.indexOf('=');
      this.cookies.set(kv.slice(0, i).trim(), kv.slice(i + 1).trim());
    }
  }
  async req(path, opts = {}, tries = 3) {
    for (let t = 1; ; t++) {
      await sleep(this.delay);
      try {
        const res = await fetch(BASE + path, {
          ...opts,
          headers: { 'User-Agent': UA, Cookie: this.cookieHeader(), ...(opts.headers || {}) },
        });
        this.keep(res);
        if (!res.ok) throw new Error(`HTTP ${res.status} ${path.slice(0, 80)}`);
        return res;
      } catch (e) {
        if (t >= tries) throw e;
        await sleep(2000 * t);
      }
    }
  }
  async init() {
    const html = await (await this.req('/Kullanim/TavsiyeArama')).text();
    this.token = /name="__RequestVerificationToken" type="hidden" value="([^"]+)"/.exec(html)[1];
    this.groups = [...html.matchAll(/<option[^>]*value="(\d+)"[^>]*>([^<]*)/g)].map((m) => ({ id: Number(m[1]), ad: m[2].trim() }));
    return this;
  }
  async keyword(q) {
    const res = await this.req(`/Kullanim/TavsiyeAramaKelimesiGetir3?id=${encodeURIComponent(q)}&pageSize=25`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    return res.json();
  }
  /** Seçili arama kimlikleri (+ ruhsat grubu) için tüm satırlar. capped=true ise sunucu 250'de kesti. */
  async search(ids, grup = -1, { orderCol = 0, dir = 'asc' } = {}) {
    const body = new URLSearchParams();
    body.set('__RequestVerificationToken', this.token);
    ids.forEach((id) => body.append('Filtre.SeciliAramalar', String(id)));
    body.set('Filtre.SecilenRuhsatGrupId', String(grup));
    const param1 = await (await this.req('/Kullanim/TavsiyeArama', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })).text();
    const rows = [];
    let total = Infinity;
    for (let start = 0; start < total; start += 100) {
      const q = new URLSearchParams({ draw: '1', start: String(start), length: '100', 'order[0][column]': String(orderCol), 'order[0][dir]': dir, 'search[value]': '', 'search[regex]': 'false', param1 });
      COLS.forEach((c, i) => {
        q.set(`columns[${i}][data]`, c);
        q.set(`columns[${i}][name]`, '');
        q.set(`columns[${i}][searchable]`, 'true');
        q.set(`columns[${i}][orderable]`, 'true');
        q.set(`columns[${i}][search][value]`, '');
        q.set(`columns[${i}][search][regex]`, 'false');
      });
      const j = await (await this.req(`/Kullanim/TavsiyeGetir?${q}`, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json();
      total = j.recordsFiltered;
      rows.push(...j.data);
      if (!j.data.length) break;
    }
    return { rows, capped: rows.length >= 250 };
  }
}

const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
/** Sunucu satırını önceki CSV ile aynı alanlara çevirir. */
export function normalize(r) {
  const sure = strip(r.ilacHasatArasiSure);
  const g = /(\d+)\s*G[ÜU]N/i.exec(sure);
  return {
    kayit_no: r.id,
    bitki: r.bitkiBirlesikAdi,
    zararli: r.zararliBirlesikAdi || '',
    zararli_id: r.zararliId ?? null,
    etken_madde: r.aktifMaddeAdi || '',
    urun: (r.ruhsatBirlesikAdi || '').trim(),
    grup: r.ruhsatGrubu || '',
    doz: strip(r.dozu),
    hasada_kalan_sure: sure,
    hasada_kalan_gun: g ? Number(g[1]) : null,
    durum: r.tavsiyeDurumu || '',
    tavsiye_tarihi: (r.tavsiyeTarihi || '').slice(0, 10),
    kayit_turu: r.tavsiyeKontrollerAdi || '',
  };
}
