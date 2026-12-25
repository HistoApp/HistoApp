// Veri katmanı: HistoApp sunucusuna (Cloudflare) bağlanır. Ekran kodlarına küçük bir belge arayüzü sunar
// (doc, collection, onSnapshot, setDoc…).
//
// Nasıl çalışır: giriş yapan kişinin görebildiği bütün kayıtlar bir kez indirilir ve telefonda tutulur.
// Uygulama açıkken birkaç saniyede bir "son sürümden sonra ne değişti" diye sorulur, sadece değişenler gelir.

export const ready = true;
export const app = {}, auth = {}, db = { __db: true };

const API = '/api/';
const YOKLAMA_MS = 4000;
const ESITLEME_DISI = new Set(['kodlar', 'kodlar/kisiler', 'girisler', 'people', 'tokens', 'preps/photos']); // sunucudakiyle aynı
const grupAdi = yol => yol.split('/').filter((_, i) => i % 2 === 0).join('/');

class Hata extends Error { constructor(mesaj, code, durum) { super(mesaj); this.code = code; this.durum = durum; } }
async function istek(yol, govde, yontem = 'POST') {
  let r;
  try {
    r = await fetch(API + yol, {
      method: yontem, credentials: 'same-origin',
      headers: yontem === 'POST' ? { 'Content-Type': 'application/json', 'X-HistoApp': '1' } : {},
      body: yontem === 'POST' ? JSON.stringify(govde || {}) : undefined
    });
  } catch (e) { throw new Hata('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.', 'unavailable', 0); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const code = { 401: 'unauthenticated', 403: 'permission-denied', 404: 'not-found', 409: 'already-exists', 429: 'resource-exhausted' }[r.status] || 'internal';
    const h = new Hata(j.hata || j.mesaj || 'İşlem yapılamadı.', code, r.status);
    h.veri = j; throw h;
  }
  return j;
}

// ---- Değerler: sunucudaki {__t:'ts', v} ↔ uygulamadaki zaman nesnesi ----
class Zaman {
  constructor(iso) { this.v = iso; this._ms = Date.parse(iso); }
  toDate() { return new Date(this._ms); }
  toMillis() { return this._ms; }
  get seconds() { return Math.floor(this._ms / 1000); }
  toJSON() { return { __t: 'ts', v: this.v }; }
  valueOf() { return this._ms; }
}
const ZAMAN = { __s: 'zaman' }, SIL = { __s: 'sil' };
function coz(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(coz);
  if (v.__t === 'ts') return new Zaman(v.v);
  const o = {}; for (const k in v) o[k] = coz(v[k]); return o;
}
function kodla(v) {
  if (v === ZAMAN || v === SIL) return { ...v };
  if (v instanceof Zaman) return v.toJSON();
  if (v instanceof Date) return { __t: 'ts', v: v.toISOString() };
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(kodla);
  const o = {}; for (const k in v) if (v[k] !== undefined) o[k] = kodla(v[k]); return o;
}
// Ekranlara verilen kopya: zaman nesneleri korunarak derin kopya
function kopyala(v) {
  if (v === null || typeof v !== 'object' || v instanceof Zaman) return v;
  if (Array.isArray(v)) return v.map(kopyala);
  const o = {}; for (const k in v) o[k] = kopyala(v[k]); return o;
}

// ---- Yerel kopya ----
const kopya = new Map();   // yol → veri (çözülmüş)
let surum = 0, esitlendi = false, kimlik = null;
const dinleyiciler = new Set();

function belgeAnlik(yol, veri = kopya.get(yol)) {
  const id = yol.split('/').pop();
  return { id, ref: { path: yol, id }, exists: () => veri !== undefined && veri !== null, data: () => (veri == null ? undefined : kopyala(veri)) };
}
function sorguCalistir(s, kaynak = kopya) {
  const on = s.yol + '/', derinlik = s.yol.split('/').length + 1;
  let liste = [];
  for (const [yol, veri] of kaynak) if (yol.startsWith(on) && yol.split('/').length === derinlik) liste.push(belgeAnlik(yol, veri));
  for (const [alan, yon] of [...(s.sirala || [])].reverse()) {
    const d = x => { const v = x.data()?.[alan]; return v instanceof Zaman ? v.toMillis() : v; };
    liste.sort((a, b) => { const x = d(a), y = d(b); return (x > y ? 1 : x < y ? -1 : 0) * (yon === 'desc' ? -1 : 1); });
  }
  if (s.sinir) liste = liste.slice(0, s.sinir);
  return { docs: liste, size: liste.length, empty: !liste.length, forEach: f => liste.forEach(f) };
}
function bildir(dl) {
  try { dl.cb(dl.tur === 'doc' ? belgeAnlik(dl.yol) : sorguCalistir(dl)); } catch (e) { console.error(e); }
}
const altinda = (yol, kol) => yol.startsWith(kol + '/') && yol.split('/').length === kol.split('/').length + 1;
function degisenleriBildir(yollar) {
  for (const dl of [...dinleyiciler]) {
    if (!dinleyiciler.has(dl)) continue;
    const ilgili = dl.tur === 'doc' ? yollar.has(dl.yol) : [...yollar].some(y => altinda(y, dl.yol));
    if (ilgili) bildir(dl);
  }
}
function uygula(belgeler, tam) {
  const degisen = new Set();
  if (tam) { for (const y of kopya.keys()) degisen.add(y); kopya.clear(); }
  for (const [yol, veri] of belgeler) {
    if (veri === null) kopya.delete(yol); else kopya.set(yol, coz(veri));
    degisen.add(yol);
  }
  return degisen;
}

// Telefonda saklama: uygulama internetsiz de son görülen verilerle açılsın
const DEPO = 'hp-kopya-v1';
function kaydet() {
  try { localStorage.setItem(DEPO, JSON.stringify({ kimlik, surum, belgeler: [...kopya].map(([y, v]) => [y, kodla(v)]) })); } catch (e) { }
}
function yukle(uid) {
  try {
    const d = JSON.parse(localStorage.getItem(DEPO) || 'null');
    if (!d || d.kimlik !== uid) return false;
    uygula(d.belgeler, true); surum = d.surum; return true;
  } catch (e) { return false; }
}
let kaydetZamanlayici;
const kaydetSonra = () => { clearTimeout(kaydetZamanlayici); kaydetZamanlayici = setTimeout(kaydet, 1500); };

let yoklaniyor = null, sonrakiYoklama = null, baglantiYok = false, tamGerek = false;
const yetki = () => { const p = kimlik && kopya.get('users/' + kimlik); return p ? `${p.onayli}|${p.rol}` : ''; };
function yokla() {
  if (!yoklaniyor) yoklaniyor = yoklaIc().finally(() => { yoklaniyor = null; });
  return yoklaniyor;
}
async function yoklaIc() {
  clearTimeout(sonrakiYoklama);
  try {
    const j = await istek('esitle', { since: esitlendi && !tamGerek ? surum : 0 });
    const yetkiOnce = yetki();
    const degisen = uygula(j.belgeler, j.tam);
    tamGerek = false;
    // Kişinin rolü ya da onayı değiştiyse görebileceği kayıtlar da değişir: bir sonraki sefer her şey baştan alınır
    if (esitlendi && yetki() !== yetkiOnce) tamGerek = true;
    surum = j.surum;
    const ilk = !esitlendi; esitlendi = true; baglantiYok = false;
    if (ilk) dinleyiciler.forEach(bildir); else if (degisen.size) degisenleriBildir(degisen);
    if (degisen.size || ilk) kaydetSonra();
  } catch (e) {
    if (!esitlendi && !baglantiYok) { baglantiYok = true; [...dinleyiciler].forEach(dl => dl.hata?.(e)); }
  } finally {
    if (document.visibilityState === 'visible') sonrakiYoklama = setTimeout(yokla, YOKLAMA_MS);
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') yokla(); else clearTimeout(sonrakiYoklama); });

// ---- Giriş durumu ----
let suankiKullanici = null;
async function baslat() {
  let ben = null;
  try { ben = (await istek('ben', null, 'GET')).ben; }
  catch (e) {
    // İnternet yoksa son giriş yapan kişinin kopyasıyla aç
    try { const d = JSON.parse(localStorage.getItem(DEPO) || 'null'); if (d?.kimlik) ben = { uid: d.kimlik }; } catch (x) { }
  }
  kimlik = ben?.uid || null;
  suankiKullanici = ben ? { uid: ben.uid } : null;
  // Telefondaki kopya varsa ekranlar hemen onunla açılır. Bekleyen ekranlara haber verilmeli: sunucuda yeni bir
  // değişiklik yoksa yoklama hiçbir şey bildirmez ve ekranlar "Yükleniyor…"da kalır.
  if (kimlik && yukle(kimlik)) { esitlendi = true; dinleyiciler.forEach(bildir); }
  yokla();
}
const benHazir = baslat();

export const A = {
  getAuth: () => auth,
  onAuthStateChanged(_, cb) {
    benHazir.then(() => cb(suankiKullanici));
    return () => { };
  },
  async signOut() {
    await istek('cikis').catch(() => { });
    try { localStorage.removeItem(DEPO); } catch (e) { }
    // Bu cihazda önbelleğe alınmış program/arşiv dosyaları da silinir
    try { for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (new URL(r.url).pathname.includes('/data/')) await c.delete(r); } } catch (e) { }
  }
};

// Hesap işlemleri (e-postasız ad + PIN)
export const kopyayiSil = () => { clearTimeout(kaydetZamanlayici); try { localStorage.removeItem(DEPO); } catch (e) { } };
export const hesap = {
  async giris(ad, pin, kod) { const j = await istek('giris', { ad, pin, kod }); kopyayiSil(); return j; },
  async kayit(bilgi) { const j = await istek('kayit', bilgi); kopyayiSil(); return j; },
  pinDegistir: (eski, yeni) => istek('pin', { eski, yeni }),
  hesapSil: (uid, pin) => istek('hesap-sil', { uid, pin }),
  pinSifirla: uid => istek('pin-sifirla', { uid }),
  abone: (abonelik, cihaz) => istek('abone', { abonelik, cihaz }),
  aboneSil: endpoint => istek('abone-sil', { endpoint }),
  vapid: () => istek('vapid', null, 'GET'),
  denemeBildirimi: tur => istek('test-bildirim', { tur }),
  bildirimDurumu: () => istek('bildirim-durumu', {}),
  kisiyeDeneme: uid => istek('kisiye-deneme', { uid }),
  hocaDeneme: uid => istek('test-bildirim', { tur: 'hoca', uid }),
  herkeseDuyuru: (title, body) => istek('duyuru-gonder', { title, body }),
  quiz: (gun = '') => istek('quiz', gun ? { gun } : {}),
  quizTahmin: (tahmin, gun = '') => istek('quiz-tahmin', gun ? { tahmin, gun } : { tahmin })
};

// ---- Belge arayüzü ----
const yeniKimlik = () => {
  const h = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  return [...crypto.getRandomValues(new Uint8Array(20))].map(b => h[b % 62]).join('');
};
const parcalar = (a, r) => (a && a.__db ? r : [a.path, ...r]).join('/');

export const F = {
  doc(a, ...r) {
    if (a && a.__kol && !r.length) { const id = yeniKimlik(); return { path: a.path + '/' + id, id }; }
    const path = parcalar(a, r); return { path, id: path.split('/').pop() };
  },
  collection: (a, ...r) => ({ path: parcalar(a, r), __kol: true }),
  query: (kol, ...k) => ({ path: kol.path, __kol: true, sirala: k.filter(x => x.alan).map(x => [x.alan, x.yon]), sinir: k.find(x => x.sinir)?.sinir }),
  orderBy: (alan, yon = 'asc') => ({ alan, yon }),
  limit: sinir => ({ sinir }),
  serverTimestamp: () => ZAMAN,
  deleteField: () => SIL,

  onSnapshot(ref, cb, hata) {
    const dl = { tur: ref.__kol ? 'kol' : 'doc', yol: ref.path, sirala: ref.sirala, sinir: ref.sinir, cb, hata };
    dinleyiciler.add(dl);
    if (esitlendi) queueMicrotask(() => dinleyiciler.has(dl) && bildir(dl));
    else if (baglantiYok) queueMicrotask(() => hata?.(new Hata('Sunucuya ulaşılamadı.', 'unavailable')));
    return () => dinleyiciler.delete(dl);
  },
  async getDoc(ref) {
    if (!ESITLEME_DISI.has(grupAdi(ref.path))) {
      await benHazir; if (!esitlendi) await yokla();
      if (esitlendi) return belgeAnlik(ref.path);
    }
    const j = await istek('oku', { yol: ref.path });
    return belgeAnlik(ref.path, j.veri == null ? undefined : coz(j.veri));
  },
  async getDocs(q) {
    if (!ESITLEME_DISI.has(grupAdi(q.path + '/x'))) {
      await benHazir; await yokla();
      return sorguCalistir({ yol: q.path, sirala: q.sirala, sinir: q.sinir });
    }
    const [s] = q.sirala || [];
    const j = await istek('oku', { kol: q.path, sirala: s?.[0], azalan: s?.[1] === 'desc', sinir: q.sinir });
    return sorguCalistir({ yol: q.path }, new Map(j.belgeler.map(([y, v]) => [y, coz(v)])));
  },
  setDoc: (ref, veri) => yazdir([{ t: 'set', yol: ref.path, veri }]),
  updateDoc: (ref, veri) => yazdir([{ t: 'update', yol: ref.path, veri }]),
  deleteDoc: ref => yazdir([{ t: 'delete', yol: ref.path }]),
  async addDoc(kol, veri) { const ref = F.doc(kol); await yazdir([{ t: 'set', yol: ref.path, veri }]); return ref; },
  writeBatch() {
    const islemler = [];
    const b = {
      set: (ref, veri) => { islemler.push({ t: 'set', yol: ref.path, veri }); return b; },
      update: (ref, veri) => { islemler.push({ t: 'update', yol: ref.path, veri }); return b; },
      delete: ref => { islemler.push({ t: 'delete', yol: ref.path }); return b; },
      // Sunucu tek seferde en fazla 500 işlem kabul eder
      commit: async () => { for (let i = 0; i < islemler.length; i += 450) await yazdir(islemler.slice(i, i + 450)); }
    };
    return b;
  }
};

async function yazdir(islemler) {
  const j = await istek('yaz', { islemler: islemler.map(i => (i.veri ? { ...i, veri: kodla(i.veri) } : i)) });
  // Sunucunun kaydettiği hali hemen yerel kopyaya işle, ekranlar beklemeden güncellensin
  degisenleriBildir(uygula(j.belgeler, false));
  kaydetSonra();
  setTimeout(yokla, 300);
}
