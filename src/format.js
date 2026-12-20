// Türkçe biçimlendirme yardımcıları (Hermes'te Intl'e güvenmeden)
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

export const CROP_LABEL = { biber: 'Biber', domates: 'Domates', hıyar: 'Hıyar', patlıcan: 'Patlıcan' };
export const CROPS = Object.keys(CROP_LABEL);
export const cropLabel = (c) => CROP_LABEL[c] || (c ? c[0].toLocaleUpperCase('tr-TR') + c.slice(1) : '');

export function fmtNum(n, digits) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  let s;
  if (digits !== undefined) s = Number(n).toFixed(digits);
  else s = String(Math.round(Number(n) * 1000) / 1000);
  return s.replace('.', ',');
}

export const fmtMg = (n) => {
  if (n >= 1) return fmtNum(n, 1);
  if (n >= 0.01) return fmtNum(n, 2);
  return fmtNum(n, 3);
};

export function fmtDate(iso) {
  const d = new Date(iso);
  return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtDateTime(iso) {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${AYLAR[d.getMonth()]} · ${hh}:${mm}`;
}

export function initials(name) {
  // "Çiftçi A. K." → "AK"
  const parts = name.replace(/^Çiftçi\s+/i, '').split(/[\s.]+/).filter(Boolean);
  return parts.slice(0, 2).map((p) => p[0].toLocaleUpperCase('tr-TR')).join('') || '?';
}

/** Türkçe bulunma eki: biber→biberde, domates→domateste, hıyar→hıyarda */
export function locative(word) {
  const w = word.toLocaleLowerCase('tr-TR');
  const vowels = w.match(/[aeıioöuü]/g) || ['e'];
  const last = vowels[vowels.length - 1];
  const back = 'aıou'.includes(last);
  const hard = 'fstkçşhp'.includes(w[w.length - 1]);
  return `${w}${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
}

export const joinTr = (arr) =>
  arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} ve ${arr[arr.length - 1]}`;

export const totalArea = (parcels) => parcels.reduce((s, p) => s + Number(p.area_da || 0), 0);

/** Çiftçinin ürünleri ve toplam dekarı: [{crop, area}] */
export function cropAreas(parcels) {
  const m = {};
  parcels.forEach((p) => {
    m[p.crop] = (m[p.crop] || 0) + Number(p.area_da || 0);
  });
  return Object.entries(m).map(([crop, area]) => ({ crop, area }));
}
