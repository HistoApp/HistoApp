// Resmi tatiller ve özel günler. Hem uygulama hem sunucu (bildirimler) bu dosyayı kullanır; DOM'a dokunmaz.
//
// tur: 'tatil' (ders yok, bildirim/katılım sorusu gitmez) · 'yarim' (öğleden sonra tatil, arife) · 'ozel' (sadece not)
//
// Sabit tarihli resmi tatiller her yıl kendiliğinden gelir (2429 sayılı Kanun).
// Dini bayramlar her yıl değişir: Diyanet'in takvimine göre DINI listesine yeni yıl eklenmeli.
// Yönetimin eklediği günler (yarıyıl tatili, kongre…) veritabanındaki "ozelgunler" koleksiyonundadır.

const SABIT = [
  ['01-01', 'Yılbaşı', 'tatil'],
  ['04-23', 'Ulusal Egemenlik ve Çocuk Bayramı', 'tatil'],
  ['05-01', 'Emek ve Dayanışma Günü', 'tatil'],
  ['05-19', "Atatürk'ü Anma, Gençlik ve Spor Bayramı", 'tatil'],
  ['07-15', 'Demokrasi ve Millî Birlik Günü', 'tatil'],
  ['08-30', 'Zafer Bayramı', 'tatil'],
  ['10-28', 'Cumhuriyet Bayramı arifesi', 'yarim'],
  ['10-29', 'Cumhuriyet Bayramı', 'tatil'],
  ['03-14', 'Tıp Bayramı', 'ozel'],
  ['11-10', "Atatürk'ü Anma Günü (09:05 saygı duruşu)", 'ozel']
];

// Dini bayramlar (Diyanet İşleri Başkanlığı takvimi): [arife, ilk gün, gün sayısı]
const DINI = {
  2026: { ramazan: ['2026-03-19', '2026-03-20', 3], kurban: ['2026-05-26', '2026-05-27', 4] },
  2027: { ramazan: ['2027-03-08', '2027-03-09', 3], kurban: ['2027-05-15', '2027-05-16', 4] }
};

const gunEkle = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

function yilinGunleri(yil) {
  const l = SABIT.map(([md, ad, tur]) => ({ date: `${yil}-${md}`, ad, tur, resmi: true }));
  const d = DINI[yil];
  if (d) for (const [anahtar, ad] of [['ramazan', 'Ramazan Bayramı'], ['kurban', 'Kurban Bayramı']]) {
    const [arife, ilk, kac] = d[anahtar];
    l.push({ date: arife, ad: ad + ' arifesi', tur: 'yarim', resmi: true });
    for (let i = 0; i < kac; i++) l.push({ date: gunEkle(ilk, i), ad: `${ad} ${i + 1}. gün`, tur: 'tatil', resmi: true });
  }
  return l;
}
const onbellek = new Map();
const resmiGunler = yil => { if (!onbellek.has(yil)) onbellek.set(yil, yilinGunleri(yil)); return onbellek.get(yil); };

// Bu yılın dini bayram tarihleri tanımlı mı (yoksa yönetim ekranında uyarı gösterilir)
export const diniTanimli = yil => !!DINI[yil];

// Bir günün tatil/özel gün bilgileri. ekler: veritabanındaki özel günler [{ date, bitis?, ad, tur }]
// Aynı gün hem tatil hem yarım gün düşerse (ör. 19 Mayıs ve bayram) hepsi listelenir.
export function gunBilgisi(tarih, ekler = []) {
  const out = resmiGunler(Number(tarih.slice(0, 4))).filter(x => x.date === tarih);
  for (const e of ekler) if (e.date && e.ad && tarih >= e.date && tarih <= (e.bitis || e.date)) out.push({ ...e, resmi: false });
  return out;
}
export const tatilMi = (tarih, ekler) => gunBilgisi(tarih, ekler).some(x => x.tur === 'tatil');

// İki tarih arasındaki (dahil) bütün tatil/özel günler, tarihe göre sıralı
export function aralik(ilk, son, ekler = []) {
  const out = [];
  for (let g = ilk; g <= son; g = gunEkle(g, 1)) for (const x of gunBilgisi(g, ekler)) out.push({ ...x, gun: g });
  return out;
}

export const isaret = x => x.tur === 'tatil' ? (x.resmi ? '🇹🇷' : '🏖️') : x.tur === 'yarim' ? '🌗' : '⭐';
