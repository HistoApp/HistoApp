// Günün preparatı: her gün herkese aynı soru. Görüntü en yakından başlar, her tahminde bir kademe uzaklaşır.
// Cevaplar sadece sunucuda (data/quiz/havuz.json uygulamayla birlikte sunulmaz); oyun bitmeden telefona gitmez.
// Oyun kayıtları: quizOyun/<gün>_<uid> (istemci doğrudan okuyamaz, sadece bu uç noktalardan).
import havuz from '../../data/quiz/havuz.json';
import { belgeOku, yaz, HataIstek } from './depo.js';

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

async function siralama(env, g) {
  const q = await env.DB.prepare("SELECT veri FROM belgeler WHERE grup = 'quizOyun' AND yol LIKE ? ESCAPE '\\' AND silindi = 0").bind(`quizOyun/${g}\\_%`).all().catch(() => ({ results: [] }));
  return (q.results || []).map(r => JSON.parse(r.veri)).filter(o => o.bitti)
    .map(o => ({ ad: o.ad || '?', dogru: !!o.dogru, kademe: o.tahminler.length, bitis: o.bitis || '' }))
    .sort((a, b) => (b.dogru - a.dogru) || (a.kademe - b.kademe) || a.bitis.localeCompare(b.bitis));
}

// Seri: bugünden (bugün bitmemişse dünden) geriye, doğru bilinen ardışık günler
async function istatistik(env, uid, g) {
  const q = await env.DB.prepare("SELECT yol, veri FROM belgeler WHERE grup = 'quizOyun' AND yol LIKE ? ESCAPE '\\' AND silindi = 0").bind(`quizOyun/%\\_${uid}`).all().catch(() => ({ results: [] }));
  const gunler = new Map((q.results || []).map(r => [r.yol.slice(9, 19), JSON.parse(r.veri)]));
  let seri = 0, d = gunler.get(g)?.bitti ? g : oncekiGun(g);
  while (gunler.get(d)?.dogru) { seri++; d = oncekiGun(d); }
  const biten = [...gunler.values()].filter(o => o.bitti);
  return { seri, oynanan: biten.length, bilinen: biten.filter(o => o.dogru).length };
}

export async function quizDurumu(env, ben) {
  const g = trBugun(), s = gununSorusu(g);
  if (!s) return { yok: true };
  const o = await belgeOku(env, yolu(g, ben.uid)) || { tahminler: [] };
  const bitti = !!o.bitti, acik = bitti ? KADEME : Math.min(KADEME, o.tahminler.length + 1);
  return {
    gun: g, no: gunNo(g) - gunNo(BASLANGIC) + 1, kademe: KADEME, acik,
    gorseller: s.gorseller.slice(0, acik).map(f => `data/quiz/${s.id}/${f}`),
    tahminler: o.tahminler, bitti, dogru: !!o.dogru,
    istatistik: await istatistik(env, ben.uid, g),
    ...(bitti ? { cevap: s.cevap, boya: s.boya, aciklama: s.aciklama, kaynak: s.kaynak, siralama: await siralama(env, g) } : {})
  };
}

export async function quizTahmin(env, ben, metin) {
  const tahmin = String(metin ?? '').trim().slice(0, 60);
  const g = trBugun(), s = gununSorusu(g);
  if (!s) throw new HataIstek(404, 'Bugün soru yok.');
  const o = await belgeOku(env, yolu(g, ben.uid)) || { tahminler: [] };
  if (o.bitti) throw new HataIstek(409, 'Bugünün oyununu bitirdin.');
  // Boş tahmin = "bilmiyorum, uzaklaştır"
  const d = !!tahmin && dogruMu(s, tahmin);
  o.tahminler.push({ t: tahmin, d });
  if (d || o.tahminler.length >= KADEME) Object.assign(o, { bitti: true, dogru: d, bitis: new Date().toISOString() });
  o.ad = ben.profil?.ad || '';
  await yaz(env, null, [{ t: 'set', yol: yolu(g, ben.uid), veri: o }], { kuralsiz: true });
  return quizDurumu(env, ben);
}
