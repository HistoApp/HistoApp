// Belge deposu: kayıtları yol/belge düzeninde (koleksiyon/kimlik/…) D1 üzerinde tutar.
import { okuIzni, yazIzni, ESITLEME_DISI } from './kurallar.js';

export const kolYolu = yol => yol.split('/').slice(0, -1).join('/');
export const grupAdi = yol => yol.split('/').filter((_, i) => i % 2 === 0).join('/');
const GECERLI_YOL = /^[A-Za-z0-9_\-.]{1,200}(\/[A-Za-z0-9_\-.:çğıöşüÇĞİÖŞÜ%]{1,300})*$/;
export const yolGecerli = yol => typeof yol === 'string' && GECERLI_YOL.test(yol) && yol.split('/').length % 2 === 0 && !yol.includes('..');

// İstemciden gelen veriyi temizler; özel işaretleri çözer.
//  {__s:'zaman'} → sunucu zamanı, {__s:'sil'} → alanı sil
function coz(v, simdi) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => coz(x, simdi));
  if (v.__s === 'zaman') return { __t: 'ts', v: simdi, sunucu: true };
  if (v.__s === 'sil') return SIL;
  if (v.__t === 'ts') return { __t: 'ts', v: String(v.v) };
  const o = {};
  for (const [k, x] of Object.entries(v)) o[k] = coz(x, simdi);
  return o;
}
const SIL = Symbol('sil');
const silinenleriAt = o => { for (const k of Object.keys(o)) if (o[k] === SIL) delete o[k]; return o; };
// Kurallar kontrol edildikten sonra "sunucu" işaretini kaldırır
const sadelestir = v => JSON.parse(JSON.stringify(v, (k, x) => (k === 'sunucu' ? undefined : x)));

// "a.b" biçimindeki alan yollarıyla güncelleme
function alanYaz(o, alan, deger) {
  const p = alan.split('.');
  let h = o;
  for (let i = 0; i < p.length - 1; i++) { if (typeof h[p[i]] !== 'object' || h[p[i]] === null) h[p[i]] = {}; else h[p[i]] = { ...h[p[i]] }; h = h[p[i]]; }
  if (deger === SIL) delete h[p.at(-1)]; else h[p.at(-1)] = deger;
}

export async function belgeOku(env, yol) {
  const r = await env.DB.prepare('SELECT veri FROM belgeler WHERE yol = ? AND silindi = 0').bind(yol).first();
  return r ? JSON.parse(r.veri) : null;
}

// islemler: [{ t: 'set'|'update'|'delete'|'create', yol, veri }]
// Hepsi tek seferde ve hep birlikte yazılır; biri reddedilirse hiçbiri yazılmaz.
export async function yaz(env, ben, islemler, { kuralsiz = false } = {}) {
  if (!Array.isArray(islemler) || !islemler.length || islemler.length > 500) throw new HataIstek(400, 'Geçersiz istek');
  const simdi = new Date().toISOString();
  const mevcut = new Map();
  const yollar = [...new Set(islemler.map(i => i.yol))];
  for (const yol of yollar) if (!yolGecerli(yol)) throw new HataIstek(400, 'Geçersiz yol: ' + yol);
  // Mevcut halleri topluca oku
  for (let i = 0; i < yollar.length; i += 50) {
    const parca = yollar.slice(i, i + 50);
    const q = await env.DB.prepare(`SELECT yol, veri FROM belgeler WHERE silindi = 0 AND yol IN (${parca.map(() => '?').join(',')})`).bind(...parca).all();
    q.results.forEach(r => mevcut.set(r.yol, JSON.parse(r.veri)));
  }
  const sonuc = new Map(); // yol → yeni veri (null = silinecek)
  for (const is of islemler) {
    const once = sonuc.has(is.yol) ? sonuc.get(is.yol) : (mevcut.get(is.yol) ?? null);
    let sonra;
    if (is.t === 'delete') sonra = null;
    else if (is.t === 'set' || is.t === 'create') {
      if (is.t === 'create' && once) throw new HataIstek(409, 'Bu kayıt zaten var');
      if (!is.veri || typeof is.veri !== 'object' || Array.isArray(is.veri)) throw new HataIstek(400, 'Geçersiz veri');
      sonra = silinenleriAt(coz(is.veri, simdi));
    } else if (is.t === 'update') {
      if (!once) throw new HataIstek(404, 'Güncellenecek kayıt bulunamadı');
      sonra = structuredClone(once);
      for (const [alan, x] of Object.entries(is.veri || {})) alanYaz(sonra, alan, coz(x, simdi));
    } else throw new HataIstek(400, 'Geçersiz işlem');
    if (!kuralsiz && !yazIzni(ben, is.yol, mevcut.get(is.yol) ?? null, sonra)) throw new HataIstek(403, 'Bu işlem için yetkin yok');
    sonuc.set(is.yol, sonra);
  }
  // Boyut sınırı (D1 satır sınırının altında kal)
  for (const [yol, v] of sonuc) if (v && JSON.stringify(v).length > 1_500_000) throw new HataIstek(413, 'Kayıt çok büyük: ' + yol);

  // Sayaç artışı ve yazmalar tek işlemde: yarım kalan ya da sırası karışan yazma olmaz
  const ifadeler = [env.DB.prepare('UPDATE sayac SET n = n + 1 WHERE id = 1')];
  for (const [yol, v] of sonuc) {
    ifadeler.push(env.DB.prepare(`INSERT INTO belgeler (yol, kol, grup, veri, surum, silindi) VALUES (?, ?, ?, ?, (SELECT n FROM sayac WHERE id = 1), ?)
      ON CONFLICT(yol) DO UPDATE SET veri = excluded.veri, surum = excluded.surum, silindi = excluded.silindi`)
      .bind(yol, kolYolu(yol), grupAdi(yol), v ? JSON.stringify(sadelestir(v)) : null, v ? 0 : 1));
  }
  ifadeler.push(env.DB.prepare('SELECT n FROM sayac WHERE id = 1'));
  const sonuclar = await env.DB.batch(ifadeler);
  const surum = sonuclar.at(-1).results[0].n;
  for (const [yol, v] of sonuc) if (v) sonuc.set(yol, sadelestir(v));
  return { surum, sonuc };
}

// Telefonun elindeki sürümden sonra değişen, kişinin görebileceği belgeler.
// Okuma kuralları içeriğe değil yola bakar; bu yüzden veri çözülmeden olduğu gibi aktarılır (az işlemci).
export async function esitle(env, ben, since) {
  const ust = (await env.DB.prepare('SELECT n FROM sayac WHERE id = 1').first()).n;
  // Telefonun kopyası çok eskiyse (silinme izleri temizlenmiş) her şey baştan gönderilir
  const budama = (await env.DB.prepare("SELECT t FROM gonderilenler WHERE anahtar = 'budama'").first())?.t || 0;
  const tam = !since || since > ust || since < budama;
  const disari = [...ESITLEME_DISI];
  const q = await env.DB.prepare(`SELECT yol, veri, silindi FROM belgeler WHERE surum > ? AND grup NOT IN (${disari.map(() => '?').join(',')})
    ${tam ? 'AND silindi = 0' : ''}`).bind(tam ? 0 : since, ...disari).all();
  const parcalar = [];
  for (const r of q.results) if (okuIzni(ben, r.yol, null)) parcalar.push(`[${JSON.stringify(r.yol)},${r.silindi ? 'null' : r.veri}]`);
  return `{"surum":${ust},"tam":${tam},"belgeler":[${parcalar.join(',')}]}`;
}

// Tek belge ya da (eşitlemeye girmeyen) bir koleksiyon okuma
export async function oku(env, ben, { yol, kol, sirala, azalan, sinir }) {
  if (yol) {
    if (!yolGecerli(yol)) throw new HataIstek(400, 'Geçersiz yol');
    const veri = await belgeOku(env, yol);
    if (!okuIzni(ben, yol, veri, true)) throw new HataIstek(403, 'Bu kaydı görme yetkin yok');
    return { yol, veri };
  }
  if (typeof kol !== 'string' || !yolGecerli(kol + '/x')) throw new HataIstek(400, 'Geçersiz koleksiyon');
  const q = await env.DB.prepare('SELECT yol, veri FROM belgeler WHERE kol = ? AND silindi = 0').bind(kol).all();
  let liste = q.results.map(r => [r.yol, JSON.parse(r.veri)]).filter(([y, v]) => okuIzni(ben, y, v));
  if (sirala) {
    const deger = v => { const x = v?.[sirala]; return x?.__t === 'ts' ? x.v : x; };
    liste.sort((a, b) => { const x = deger(a[1]), y = deger(b[1]); return (x > y ? 1 : x < y ? -1 : 0) * (azalan ? -1 : 1); });
  }
  if (sinir) liste = liste.slice(0, sinir);
  return { belgeler: liste };
}

export class HataIstek extends Error {
  constructor(durum, mesaj) { super(mesaj); this.durum = durum; }
}
