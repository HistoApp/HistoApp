// Günün preparatı: her gün herkese aynı soru. Görüntü en yakından başlar, her tahminde bir kademe uzaklaşır.
// Cevaplar sadece sunucuda (data/quiz/havuz.json uygulamayla birlikte sunulmaz); oyun bitmeden telefona gitmez.
// Oyun kayıtları: quizOyun/<gün>_<uid> (istemci doğrudan okuyamaz, sadece bu uç noktalardan).
// Geçmiş günler de oynanabilir; o gün sonra oynanan oyun "gec" işaretlenir: skor tablosuna ve seriye sayılmaz.
import havuz from '../../data/quiz/havuz.json';
import { belgeOku, yaz, HataIstek } from './depo.js';
import { SISTEMLER } from './sistemler.js';

const KADEME = 4;
const BASLANGIC = '2026-12-01'; // 1 numaralı gün
export const trBugun = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const gunNo = g => Math.floor(Date.parse(g + 'T00:00:00Z') / 864e5);
const oncekiGun = g => new Date(Date.parse(g + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);

// Sıra: havuzdaki sorular eklenme sırasıyla dönüşümlü gelir
export function gununSorusu(g) {
  if (!havuz.length) return null;
  return havuz[((gunNo(g) - gunNo(BASLANGIC)) % havuz.length + havuz.length) % havuz.length];
}

const sade = t => String(t || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const dogruMu = (s, tahmin) => [s.cevap, ...(s.esanlam || [])].some(c => sade(c) === sade(tahmin));
const yolu = (g, uid) => `quizOyun/${g}_${uid}`;

// Organ adı (ve eş anlamlıları) → sistem
const SISTEM = new Map();
for (const [sis, organlar] of Object.entries(SISTEMLER)) for (const o of organlar) SISTEM.set(sade(o), sis);
for (const q of havuz) {
  const sis = q.sistem || SISTEM.get(sade(q.cevap));
  if (sis) for (const c of [q.cevap, ...(q.esanlam || [])]) if (!SISTEM.has(sade(c))) SISTEM.set(sade(c), sis);
}
const soruSistemi = s => s.sistem || SISTEM.get(sade(s.cevap)) || null;
const ayniSistem = (s, tahmin) => { const a = soruSistemi(s); return !!a && SISTEM.get(sade(tahmin)) === a; };

// Puan: 1. kademede bilmek 4, 2. kademede 3, 3. kademede 2, 4. kademede 1; bilemezsen 0
const PUAN = o => o.dogru ? KADEME + 1 - o.tahminler.length : 0;
const haftaBasi = g => { const t = new Date(g + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - (t.getUTCDay() + 6) % 7); return t.toISOString().slice(0, 10); };

// Skor tablosu: bu hafta, bu ay, genel. Kullanıcı kimlikleri telefona gitmez; sadece ad ve "ben" işareti.
async function skorTablosu(env, benUid, g) {
  const q = await env.DB.prepare("SELECT yol, veri FROM belgeler WHERE grup = 'quizOyun' AND silindi = 0").all().catch(() => ({ results: [] }));
  const hb = haftaBasi(g), ay = g.slice(0, 7);
  const donem = { hafta: new Map(), ay: new Map(), genel: new Map() };
  const adlar = new Map();
  for (const r of q.results || []) {
    const gun = r.yol.slice(9, 19), uid = r.yol.slice(20), o = JSON.parse(r.veri);
    if (!o.bitti || gun > g || o.gec) continue;
    if (o.ad && (!adlar.has(uid) || gun >= adlar.get(uid).gun)) adlar.set(uid, { ad: o.ad, gun });
    const ekle = m => { const x = m.get(uid) || { puan: 0, oyun: 0, bilinen: 0 }; x.puan += PUAN(o); x.oyun++; x.bilinen += o.dogru ? 1 : 0; m.set(uid, x); };
    ekle(donem.genel); if (gun.startsWith(ay)) ekle(donem.ay); if (gun >= hb) ekle(donem.hafta);
  }
  const liste = m => [...m.entries()].map(([uid, x]) => ({ ad: adlar.get(uid)?.ad || '?', ...x, ...(uid === benUid ? { ben: true } : {}) }))
    .sort((a, b) => (b.puan - a.puan) || (b.bilinen - a.bilinen) || (a.oyun - b.oyun) || a.ad.localeCompare(b.ad, 'tr'));
  return { hafta: liste(donem.hafta), ay: liste(donem.ay), genel: liste(donem.genel) };
}

async function siralama(env, g) {
  const q = await env.DB.prepare("SELECT veri FROM belgeler WHERE grup = 'quizOyun' AND yol LIKE ? ESCAPE '\\' AND silindi = 0").bind(`quizOyun/${g}\\_%`).all().catch(() => ({ results: [] }));
  return (q.results || []).map(r => JSON.parse(r.veri)).filter(o => o.bitti)
    .map(o => ({ ad: o.ad || '?', dogru: !!o.dogru, kademe: o.tahminler.length, bitis: o.bitis || '', kareler: o.tahminler.map(t => t.d ? 'y' : t.s ? 's' : 'k').join(''), ...(o.gec ? { gec: true } : {}) }))
    .sort((a, b) => (!!a.gec - !!b.gec) || (b.dogru - a.dogru) || (a.kademe - b.kademe) || a.bitis.localeCompare(b.bitis));
}

// Seri: bugünden (bugün bitmemişse dünden) geriye, doğru bilinen ardışık günler
async function istatistik(env, uid, g) {
  const q = await env.DB.prepare("SELECT yol, veri FROM belgeler WHERE grup = 'quizOyun' AND yol LIKE ? ESCAPE '\\' AND silindi = 0").bind(`quizOyun/%\\_${uid}`).all().catch(() => ({ results: [] }));
  const gunler = new Map((q.results || []).map(r => [r.yol.slice(9, 19), JSON.parse(r.veri)]));
  let seri = 0, d = gunler.get(g)?.bitti ? g : oncekiGun(g);
  while (gunler.get(d)?.dogru && !gunler.get(d).gec) { seri++; d = oncekiGun(d); }
  const biten = [...gunler.values()].filter(o => o.bitti);
  // Geçmiş günler: her biri için oynanmadı / doğru / yanlış (cevap yok)
  const arsiv = [];
  for (let x = oncekiGun(g); x >= BASLANGIC; x = oncekiGun(x)) {
    const o = gunler.get(x);
    arsiv.push({ gun: x, no: gunNo(x) - gunNo(BASLANGIC) + 1, ...(o?.bitti ? { bitti: true, dogru: !!o.dogru, kareler: o.tahminler.map(t => t.d ? 'y' : t.s ? 's' : 'k').join(''), ...(o.gec ? { gec: true } : {}) } : o?.tahminler?.length ? { yarim: true } : {}) });
  }
  return { seri, oynanan: biten.length, bilinen: biten.filter(o => o.dogru).length, arsiv };
}

// İstenen gün: boşsa bugün; BASLANGIC ile bugün arasında olmalı
function gunSec(gun) {
  const bugun = trBugun();
  if (!gun) return bugun;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun) || gun < BASLANGIC || gun > bugun) throw new HataIstek(400, 'Bu gün için oyun yok.');
  return gun;
}

export async function quizDurumu(env, ben, gun) {
  const bugun = trBugun(), g = gunSec(gun), s = gununSorusu(g);
  if (!s) return { yok: true };
  const o = await belgeOku(env, yolu(g, ben.uid)) || { tahminler: [] };
  const bitti = !!o.bitti, acik = bitti ? KADEME : Math.min(KADEME, o.tahminler.length + 1);
  return {
    gun: g, bugun, gecmis: g < bugun, no: gunNo(g) - gunNo(BASLANGIC) + 1, kademe: KADEME, acik,
    gorseller: s.gorseller.slice(0, acik).map(f => `data/quiz/${s.id}/${f}`),
    tahminler: o.tahminler, bitti, dogru: !!o.dogru,
    istatistik: await istatistik(env, ben.uid, bugun),
    skor: await skorTablosu(env, ben.uid, bugun),
    ...(bitti ? { cevap: s.cevap, boya: s.boya, aciklama: s.aciklama, kaynak: s.kaynak, siralama: await siralama(env, g) } : {})
  };
}

export async function quizTahmin(env, ben, metin, gun) {
  const tahmin = String(metin ?? '').trim().slice(0, 60);
  const g = gunSec(gun), s = gununSorusu(g);
  if (!s) throw new HataIstek(404, 'Bu gün için soru yok.');
  const o = await belgeOku(env, yolu(g, ben.uid)) || { tahminler: [] };
  if (o.bitti) throw new HataIstek(409, 'Bu günün oyununu bitirdin.');
  if (g < trBugun()) o.gec = true;
  // Boş tahmin = "bilmiyorum, uzaklaştır"
  const d = !!tahmin && dogruMu(s, tahmin);
  o.tahminler.push(d || !tahmin ? { t: tahmin, d } : { t: tahmin, d, s: ayniSistem(s, tahmin) });
  if (d || o.tahminler.length >= KADEME) Object.assign(o, { bitti: true, dogru: d, bitis: new Date().toISOString() });
  o.ad = ben.profil?.ad || '';
  await yaz(env, null, [{ t: 'set', yol: yolu(g, ben.uid), veri: o }], { kuralsiz: true });
  return quizDurumu(env, ben, g);
}
