// DEMO VERİSİ — gerçek kişi ve gerçek ölçüm içermez. Değerler örnektir.
// Bu dosyayı yalnızca src/mock/server.js kullanır; backend hazır olunca devre dışı kalır.

const DAY = 24 * 60 * 60 * 1000;
export const daysAgo = (n, hour = 10) => {
  const d = new Date(Date.now() - n * DAY);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const CROPS = ['biber', 'domates', 'hıyar', 'patlıcan'];

export const farmers = [
  {
    id: 'f1',
    name: 'Çiftçi A. K.',
    district: 'Kumluca',
    cks_no: '07-1042-118',
    parcels: [
      { id: 'p1', farmer_id: 'f1', type: 'sera', area_da: 4, crop: 'biber' },
      { id: 'p2', farmer_id: 'f1', type: 'sera', area_da: 3, crop: 'domates' },
    ],
  },
  {
    id: 'f2',
    name: 'Çiftçi M. Y.',
    district: 'Demre',
    cks_no: '07-2210-034',
    parcels: [{ id: 'p3', farmer_id: 'f2', type: 'sera', area_da: 6, crop: 'domates' }],
  },
  {
    id: 'f3',
    name: 'Çiftçi H. T.',
    district: 'Finike',
    parcels: [
      { id: 'p4', farmer_id: 'f3', type: 'sera', area_da: 3, crop: 'hıyar' },
      { id: 'p5', farmer_id: 'f3', type: 'tarla', area_da: 5, crop: 'patlıcan' },
    ],
  },
  {
    id: 'f4',
    name: 'Çiftçi S. D.',
    district: 'Kaş',
    parcels: [{ id: 'p6', farmer_id: 'f4', type: 'sera', area_da: 2.5, crop: 'biber' }],
  },
  {
    id: 'f5',
    name: 'Çiftçi E. Ö.',
    district: 'Serik',
    cks_no: '07-5531-207',
    parcels: [
      { id: 'p7', farmer_id: 'f5', type: 'sera', area_da: 8, crop: 'domates' },
      { id: 'p8', farmer_id: 'f5', type: 'sera', area_da: 2, crop: 'biber' },
    ],
  },
  {
    id: 'f6',
    name: 'Çiftçi R. A.',
    district: 'Aksu',
    parcels: [{ id: 'p9', farmer_id: 'f6', type: 'sera', area_da: 4, crop: 'hıyar' }],
  },
  {
    id: 'f7',
    name: 'Çiftçi N. B.',
    district: 'Kumluca',
    parcels: [
      { id: 'p10', farmer_id: 'f7', type: 'sera', area_da: 5, crop: 'patlıcan' },
      { id: 'p11', farmer_id: 'f7', type: 'sera', area_da: 2, crop: 'biber' },
    ],
  },
];

// Ruhsat tablosu (örnek). phi_days: son ilaçlama ile hasat arası bekleme süresi.
export const pesticides = [
  {
    id: 'ps1',
    active_substance: 'spinosad',
    trade_names: ['Spino 480 SC'],
    banned: false,
    registrations: [
      { crop: 'biber', pest: 'Thrips', phi_days: 3, dose: '25 ml/da' },
      { crop: 'domates', pest: 'Domates güvesi', phi_days: 3, dose: '25 ml/da' },
      { crop: 'hıyar', pest: 'Thrips', phi_days: 3, dose: '25 ml/da' },
      { crop: 'patlıcan', pest: 'Thrips', phi_days: 3, dose: '25 ml/da' },
    ],
  },
  {
    id: 'ps2',
    active_substance: 'formetanate',
    trade_names: ['Forme 50 SP'],
    banned: false,
    registrations: [{ crop: 'domates', pest: 'Thrips', phi_days: 7, dose: '100 g/da' }],
  },
  {
    id: 'ps3',
    active_substance: 'pirimiphos-methyl',
    trade_names: ['Pirimi 50 EC'],
    banned: false,
    registrations: [
      { crop: 'domates', pest: 'Beyazsinek', phi_days: 7, dose: '150 ml/da' },
      { crop: 'patlıcan', pest: 'Beyazsinek', phi_days: 7, dose: '150 ml/da' },
    ],
  },
  {
    id: 'ps4',
    active_substance: 'chlorpyrifos-methyl',
    trade_names: ['Klorme 22 EC'],
    banned: true,
    banned_since: '2020-04-16',
    registrations: [],
  },
  {
    id: 'ps5',
    active_substance: 'pyridaben',
    trade_names: ['Pirida 20 WP'],
    banned: false,
    registrations: [
      { crop: 'biber', pest: 'Kırmızı örümcek', phi_days: 7, dose: '75 g/da' },
      { crop: 'domates', pest: 'Kırmızı örümcek', phi_days: 7, dose: '75 g/da' },
      { crop: 'hıyar', pest: 'Kırmızı örümcek', phi_days: 3, dose: '75 g/da' },
    ],
  },
  {
    id: 'ps6',
    active_substance: 'abamectin',
    trade_names: ['Abame 18 EC'],
    banned: false,
    registrations: [
      { crop: 'biber', pest: 'Kırmızı örümcek', phi_days: 7, dose: '50 ml/da' },
      { crop: 'domates', pest: 'Galeri sineği', phi_days: 3, dose: '50 ml/da' },
      { crop: 'hıyar', pest: 'Kırmızı örümcek', phi_days: 3, dose: '50 ml/da' },
      { crop: 'patlıcan', pest: 'Kırmızı örümcek', phi_days: 3, dose: '50 ml/da' },
    ],
  },
  {
    id: 'ps7',
    active_substance: 'acetamiprid',
    trade_names: ['Aseta 20 SP'],
    banned: false,
    registrations: [
      { crop: 'biber', pest: 'Yaprak biti', phi_days: 3, dose: '25 g/da' },
      { crop: 'domates', pest: 'Beyazsinek', phi_days: 3, dose: '25 g/da' },
      { crop: 'hıyar', pest: 'Yaprak biti', phi_days: 3, dose: '25 g/da' },
      { crop: 'patlıcan', pest: 'Beyazsinek', phi_days: 3, dose: '25 g/da' },
    ],
  },
  {
    id: 'ps8',
    active_substance: 'azoxystrobin',
    trade_names: ['Azoks 250 SC'],
    banned: false,
    registrations: [
      { crop: 'biber', pest: 'Külleme', phi_days: 3, dose: '80 ml/da' },
      { crop: 'domates', pest: 'Erken yanıklık', phi_days: 3, dose: '80 ml/da' },
      { crop: 'hıyar', pest: 'Külleme', phi_days: 1, dose: '80 ml/da' },
    ],
  },
  {
    id: 'ps9',
    active_substance: 'deltamethrin',
    trade_names: ['Delta 25 EC'],
    banned: false,
    registrations: [
      { crop: 'domates', pest: 'Yeşil kurt', phi_days: 3, dose: '30 ml/da' },
      { crop: 'hıyar', pest: 'Yaprak biti', phi_days: 3, dose: '30 ml/da' },
    ],
  },
  {
    id: 'ps10',
    active_substance: 'methomyl',
    trade_names: ['Meto 90 SP'],
    banned: true,
    banned_since: '2015-06-30',
    registrations: [],
  },
];

const F = (substance, value_mgkg, mrl_mgkg, status) => ({ substance, value_mgkg, mrl_mgkg, status });
const D = (test_id, value, note, days) => ({
  test_id,
  value,
  note,
  engineer_id: 'muh-01',
  decided_at: daysAgo(days, 15),
});

export const tests = [
  // Karar bekleyenler
  {
    id: 't1', farmer_id: 'f1', parcel_id: 'p1', crop: 'biber', sampled_at: daysAgo(1),
    findings: [
      F('spinosad', 0.12, 0.6, 'below'),
      F('pyridaben', 0.41, 0.3, 'above'),
      F('formetanate', 0.03, 0.01, 'not_registered'),
    ],
  },
  {
    id: 't2', farmer_id: 'f5', parcel_id: 'p7', crop: 'domates', sampled_at: daysAgo(2),
    findings: [
      F('acetamiprid', 0.08, 0.5, 'below'),
      F('chlorpyrifos-methyl', 0.02, 0.01, 'banned'),
    ],
  },
  {
    id: 't3', farmer_id: 'f3', parcel_id: 'p4', crop: 'hıyar', sampled_at: daysAgo(3),
    findings: [F('azoxystrobin', 0.21, 1.0, 'below'), F('abamectin', 0.004, 0.02, 'below')],
  },
  // Karar verilmiş
  {
    id: 't4', farmer_id: 'f2', parcel_id: 'p3', crop: 'domates', sampled_at: daysAgo(4),
    findings: [F('abamectin', 0.006, 0.02, 'below')],
    decision: D('t4', 'uygula', 'Tüm değerler sınır altında, hasat edilebilir.', 3),
  },
  {
    id: 't5', farmer_id: 'f4', parcel_id: 'p6', crop: 'biber', sampled_at: daysAgo(6),
    findings: [F('acetamiprid', 0.34, 0.3, 'above'), F('spinosad', 0.05, 0.6, 'below')],
    decision: D('t5', 'bekle', 'Acetamiprid sınır üstü. 5 gün sonra tekrar numune.', 5),
  },
  {
    id: 't6', farmer_id: 'f6', parcel_id: 'p9', crop: 'hıyar', sampled_at: daysAgo(9),
    findings: [F('methomyl', 0.04, 0.01, 'banned')],
    decision: D('t6', 'dur', 'Yasaklı madde. Parti alınmayacak, çiftçi bilgilendirildi.', 8),
  },
  {
    id: 't7', farmer_id: 'f7', parcel_id: 'p10', crop: 'patlıcan', sampled_at: daysAgo(12),
    findings: [F('pirimiphos-methyl', 0.3, 0.5, 'below')],
    decision: D('t7', 'uygula', '', 11),
  },
  {
    id: 't8', farmer_id: 'f1', parcel_id: 'p2', crop: 'domates', sampled_at: daysAgo(15),
    findings: [F('formetanate', 0.18, 0.4, 'below'), F('deltamethrin', 0.09, 0.07, 'above')],
    decision: D('t8', 'bekle', 'Deltamethrin hafif üstü, bekleme süresi tamamlansın.', 14),
  },
  {
    id: 't9', farmer_id: 'f5', parcel_id: 'p8', crop: 'biber', sampled_at: daysAgo(19),
    findings: [F('pirimiphos-methyl', 0.07, 0.01, 'not_registered')],
    decision: D('t9', 'dur', 'Biberde ruhsatsız madde.', 18),
  },
  {
    id: 't10', farmer_id: 'f2', parcel_id: 'p3', crop: 'domates', sampled_at: daysAgo(26),
    findings: [F('azoxystrobin', 0.4, 3.0, 'below')],
    decision: D('t10', 'uygula', '', 25),
  },
  {
    id: 't11', farmer_id: 'f3', parcel_id: 'p5', crop: 'patlıcan', sampled_at: daysAgo(44),
    findings: [F('acetamiprid', 0.12, 0.2, 'below'), F('pyridaben', 0.06, 0.01, 'not_registered')],
    decision: D('t11', 'dur', 'Patlıcanda ruhsatsız madde.', 43),
  },
  {
    id: 't12', farmer_id: 'f7', parcel_id: 'p11', crop: 'biber', sampled_at: daysAgo(63),
    findings: [F('spinosad', 0.2, 0.6, 'below')],
    decision: D('t12', 'uygula', '', 62),
  },
  {
    id: 't13', farmer_id: 'f4', parcel_id: 'p6', crop: 'biber', sampled_at: daysAgo(80),
    findings: [F('formetanate', 0.05, 0.01, 'not_registered'), F('abamectin', 0.01, 0.02, 'below')],
    decision: D('t13', 'bekle', 'Tekrar numune istendi.', 79),
  },
];
