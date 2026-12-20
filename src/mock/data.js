// DEMO VERİSİ — gerçek kişi ve gerçek ölçüm içermez. Değerler örnektir.
// Bu dosyayı yalnızca src/mock/server.js kullanır; backend hazır olunca devre dışı kalır.

const DAY = 24 * 60 * 60 * 1000;
export const daysAgo = (n, hour = 10) => {
  const d = new Date(Date.now() - n * DAY);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};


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

// Bulunan değer örnektir. Yasal sınır (mrl_mgkg) ve durum, server.js açılışta gerçek BKÜ tablosundan ekler.
const F = (substance, value_mgkg) => ({ substance, value_mgkg });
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
      F('spinosad', 0.12),
      F('pyridaben', 0.41),
      F('formetanate', 0.03),
    ],
  },
  {
    id: 't2', farmer_id: 'f5', parcel_id: 'p7', crop: 'domates', sampled_at: daysAgo(2),
    findings: [
      F('deltamethrin', 0.08),
      F('chlorpyrifos-methyl', 0.02),
    ],
  },
  {
    id: 't3', farmer_id: 'f3', parcel_id: 'p4', crop: 'hıyar', sampled_at: daysAgo(3),
    findings: [F('azoxystrobin', 0.21), F('abamectin', 0.004)],
  },
  // Karar verilmiş
  {
    id: 't4', farmer_id: 'f2', parcel_id: 'p3', crop: 'domates', sampled_at: daysAgo(4),
    findings: [F('abamectin', 0.006)],
    decision: D('t4', 'uygula', 'Tüm değerler sınır altında, hasat edilebilir.', 3),
  },
  {
    id: 't5', farmer_id: 'f4', parcel_id: 'p6', crop: 'biber', sampled_at: daysAgo(6),
    findings: [F('deltamethrin', 0.21), F('spinosad', 0.05)],
    decision: D('t5', 'bekle', 'Deltamethrin sınır üstü. 5 gün sonra tekrar numune.', 5),
  },
  {
    id: 't6', farmer_id: 'f6', parcel_id: 'p9', crop: 'hıyar', sampled_at: daysAgo(9),
    findings: [F('methomyl', 0.04)],
    decision: D('t6', 'dur', 'Yasaklı madde. Sevkiyat alınmayacak, çiftçi bilgilendirildi.', 8),
  },
  {
    id: 't7', farmer_id: 'f7', parcel_id: 'p10', crop: 'patlıcan', sampled_at: daysAgo(12),
    findings: [F('pirimiphos-methyl', 0.006)],
    decision: D('t7', 'uygula', '', 11),
  },
  {
    id: 't8', farmer_id: 'f1', parcel_id: 'p2', crop: 'domates', sampled_at: daysAgo(15),
    findings: [F('formetanate', 0.18), F('deltamethrin', 0.12)],
    decision: D('t8', 'bekle', 'Deltamethrin hafif üstü, bekleme süresi tamamlansın.', 14),
  },
  {
    id: 't9', farmer_id: 'f5', parcel_id: 'p8', crop: 'biber', sampled_at: daysAgo(19),
    findings: [F('pirimiphos-methyl', 0.07)],
    decision: D('t9', 'dur', 'Biberde ruhsatsız madde.', 18),
  },
  {
    id: 't10', farmer_id: 'f2', parcel_id: 'p3', crop: 'domates', sampled_at: daysAgo(26),
    findings: [F('azoxystrobin', 0.4)],
    decision: D('t10', 'uygula', '', 25),
  },
  {
    id: 't11', farmer_id: 'f3', parcel_id: 'p5', crop: 'patlıcan', sampled_at: daysAgo(44),
    findings: [F('acetamiprid', 0.12), F('pyridaben', 0.06)],
    decision: D('t11', 'dur', 'Patlıcanda ruhsatsız madde.', 43),
  },
  {
    id: 't12', farmer_id: 'f7', parcel_id: 'p11', crop: 'biber', sampled_at: daysAgo(63),
    findings: [F('spinosad', 0.2)],
    decision: D('t12', 'uygula', '', 62),
  },
  {
    id: 't13', farmer_id: 'f4', parcel_id: 'p6', crop: 'biber', sampled_at: daysAgo(80),
    findings: [F('formetanate', 0.05), F('abamectin', 0.01)],
    decision: D('t13', 'bekle', 'Tekrar numune istendi.', 79),
  },
];
