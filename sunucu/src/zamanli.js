// Her sabah çalışan işler (Türkiye saatiyle 09:00):
//  - Pazartesi: haftanın programı ve konusu belli olan haftanın semineri (herkese)
//  - Pazar–Perşembe: ertesi gün uygulama varsa katılım sorusu ve anlatıcı hatırlatması
//  - Pazartesi–Cuma: kişisel hatırlatmalar (seminer, anlatıcılık, sınav gözetmenliği)
//  - Pazar: eski kayıt kalıntılarının temizliği
// Aynı iş aynı gün iki kez çalışırsa bildirimler tekrar gönderilmez.
import { kisiyeGonder } from './push.js';
import { yaz } from './depo.js';
import { haftaBasi, gunler, mesaj as haftalikMesaj } from './mesaj/haftalik.js';
import { yarin as yarinGunu, oturumlar, genelMesaj, anlaticiMesaj, okcuMesaj } from './mesaj/gunluk.js';
import { tatilMi, aralik as ozelAralik } from '../../js/ozelgunler.js';
import { kisiUid } from '../../js/labortak.js';
import { hocaninMi, dersleriBirlestir } from '../../js/hocaortak.js';
import { gunSonra, bosKonu, seminerMesaj, seminerDuyuruMesaj, anlaticiHaftaMesaj, gozetmenMesaj } from './mesaj/hatirlatma.js';

const VARSAYILAN_HOCALAR = ['Alpaslan Gökçimen, Gökçen Gökçe Tepeli', 'Esra Gökmen Yılmaz', 'Kemal Ergin', 'Erkan Gümüş']; // js/gozetmen.js ile aynı

// ---- Veri okuma yardımcıları (süzme veritabanında yapılır, sunucu işlemcisi az kullanılır) ----
async function liste(env, grup, kosul = '', ...degerler) {
  const q = await env.DB.prepare(`SELECT yol, veri FROM belgeler WHERE grup = ? AND silindi = 0 ${kosul}`).bind(grup, ...degerler).all();
  return q.results.map(r => ({ id: r.yol.split('/').pop(), ...JSON.parse(r.veri) }));
}
const olaylar = (env, ilk, son) => liste(env, 'events', "AND json_extract(veri, '$.date') BETWEEN ? AND ?", ilk, son);
const ozelGunler = env => liste(env, 'ozelgunler');
const tekBelge = async (env, yol) => { const r = await env.DB.prepare('SELECT veri FROM belgeler WHERE yol = ? AND silindi = 0').bind(yol).first(); return r ? JSON.parse(r.veri) : null; };

async function birKez(env, anahtar) {
  const r = await env.DB.prepare('INSERT OR IGNORE INTO gonderilenler (anahtar, t) VALUES (?, ?)').bind(anahtar, Date.now()).run();
  return r.meta.changes > 0;
}
// Doğal boya teması haftası duyurusu: bir kez. Zamanlanmış görev ya da (gecikirse) ilk gelen istek tetikler.
const TEMA_BAS = Date.parse('2026-12-21T06:50:00Z'), TEMA_BIT = Date.parse('2026-12-27T21:00:00Z');
let temaDuyuruBitti = false;
export async function temaHaftasiDuyuru(env) {
  if (temaDuyuruBitti || Date.now() < TEMA_BAS || Date.now() > TEMA_BIT) return null;
  temaDuyuruBitti = true;
  if (!await birKez(env, 'tema-haftasi-2026-12')) return null;
  return herkeseDuyuru(env, {
    title: '🎨 Bu haftaya özel 4 tema',
    body: 'Doğal boyalardan: Kökboya, Karamuk, Çivit otu ve Sumak. Profil → Tema\'dan seçebilirsin; 27 Aralık\'a kadar açık.'
  });
}
export const duyuru = (env, veri) => yaz(env, null, [{ t: 'set', yol: 'duyurular/' + crypto.randomUUID().replace(/-/g, ''), veri: { ...veri, t: { __s: 'zaman' } } }], { kuralsiz: true });
const trGun = (simdi = new Date()) => new Date(simdi.getTime() + 3 * 3600e3).getUTCDay(); // 0 = pazar

// ---- Pazartesi: haftalık program. test: sadece uid'ye "[Test]" başlıkla gönderir ----
export async function haftalik(env, { test = false, uid = null } = {}) {
  const pzt = haftaBasi(), gs = gunler(pzt);
  const ev = await olaylar(env, gs[0], gs[4]);
  const notlar = await liste(env, 'notices', "AND json_extract(veri, '$.week') = ?", gs[0]);
  const { title, body: govde } = haftalikMesaj(pzt, ev, notlar, ozelAralik(gs[0], gs[4], await ozelGunler(env)));
  const lab = await tekBelge(env, 'labSorumlu/' + gs[0]), mut = await tekBelge(env, 'mutfakSorumlu/' + gs[0]);
  const body = govde + (lab?.kisiler?.length ? '\n🧪 Laboratuvar: ' + lab.kisiler.map(k => k.ad).join(' ve ') : '') + (mut?.kisiler?.length ? '\n🍳 Mutfak: ' + mut.kisiler.map(k => k.ad).join(' ve ') : '');
  const kisiler = (await liste(env, 'users')).filter(u => u.onayli && u.rol !== 'hoca' && (test ? u.id === uid : u.bildirimTercih?.haftalik !== false));
  let n = 0;
  for (const u of kisiler) n += await kisiyeGonder(env, u.id, { title: (test ? '[Test] ' : '') + title, body, url: './#takvim', tag: 'haftalik' });
  if (!test) await duyuru(env, { title, body, url: './#takvim', tur: 'haftalik' });
  return { title, body, gonderilen: n };
}

// ---- Pazartesi: öğretim üyelerine bu haftaki kendi dersleri. Dersi olmayan hocaya gönderilmez.
const GUN_KISA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
// test: uid'deki hocanın mesajı, alici'ya (deneyen yöneticiye) gider
export async function hocaHaftalik(env, { test = false, uid = null, alici = null } = {}) {
  const gs = gunler(haftaBasi());
  const ev = await olaylar(env, gs[0], gs[4]);
  const hocalar = (await liste(env, 'users')).filter(u => u.onayli && u.rol === 'hoca' && u.hocaAdi && (test ? u.id === uid : u.bildirimTercih?.haftalik !== false));
  let n = 0;
  for (const u of hocalar) {
    const dersler = dersleriBirlestir(ev.filter(e => hocaninMi(e, u.hocaAdi)));
    if (!dersler.length) { if (test) return { gonderilen: 0, not: 'Bu hafta dersi yok' }; continue; }
    const body = dersler.map(d => `${GUN_KISA[new Date(d.date + 'T12:00:00Z').getUTCDay()]} ${d.t || ''} ${d.k === 'U' ? '🔬' : '📖'} ${d.s} · ${d.topic}${d.gruplar.length ? ' (' + d.gruplar.join(', ') + ')' : ''}`).join('\n');
    n += await kisiyeGonder(env, test ? alici : u.id, { title: (test ? '[Test] ' : '') + `📚 Bu hafta ${dersler.length} dersiniz var`, body, url: './#hoca', tag: 'hoca-haftalik' });
  }
  return { gonderilen: n };
}

// ---- Pazartesi: haftanın semineri (herkese). Konusu yazılmamış ya da "seminer yok" denmiş hafta atlanır.
// Sunan kişiye gönderilmez; o zaten "yarın seminerin var" hatırlatmasını alıyor.
export async function seminerDuyuru(env, { test = false, uid = null } = {}) {
  const gs = gunler(haftaBasi());
  const ayar = (await tekBelge(env, 'config/seminer')) || {}, atla = ayar.atla || {}, zorla = ayar.zorla || {}, oz = await ozelGunler(env);
  const sem = (await olaylar(env, gs[0], gs[4]))
    .filter(e => e.k === 'M' && !bosKonu(e.topic) && !atla[e.date] && (zorla[e.date] || !tatilMi(e.date, oz)))
    .sort((a, b) => (a.date + (a.t || '')).localeCompare(b.date + (b.t || '')));
  if (!sem.length) return { gonderilen: 0, not: 'konusu belli seminer yok' };
  const kisiler = (await liste(env, 'users')).filter(u => u.onayli && u.rol !== 'hoca' && (test ? u.id === uid : u.bildirimTercih?.seminer !== false));
  let n = 0;
  for (const e of sem) {
    const m = seminerDuyuruMesaj(e);
    for (const u of kisiler) {
      if (!test && u.id === e.uid) continue;
      n += await kisiyeGonder(env, u.id, { ...m, title: (test ? '[Test] ' : '') + m.title, url: './#seminer', tag: 'seminer-duyuru-' + e.date });
    }
    if (!test) await duyuru(env, { ...m, url: './#seminer', tur: 'seminer' });
  }
  return { seminer: sem.length, gonderilen: n };
}

// ---- Yöneticinin elle gönderdiği duyuru: onaylı herkese (gönderen dahil) ve 🔔 kutusuna ----
export async function herkeseDuyuru(env, { title, body }) {
  const kisiler = (await liste(env, 'users')).filter(u => u.onayli && u.rol !== 'hoca');
  let n = 0, ulasan = 0;
  const tag = 'duyuru-' + Date.now();
  for (const u of kisiler) { const k = await kisiyeGonder(env, u.id, { title, body, url: './#takvim', tag }); n += k; if (k) ulasan++; }
  await duyuru(env, { title, body, url: './#takvim', tur: 'duyuru' });
  return { kisi: kisiler.length, ulasan, cihaz: n };
}

// ---- Ertesi günün uygulaması: katılım sorusu ----
export async function gunluk(env, { test = false, uid = null, gun = null } = {}) {
  gun ||= yarinGunu();
  if (tatilMi(gun, await ozelGunler(env))) return { gun, gonderilen: 0, not: 'tatil' };
  const ots = oturumlar(gun, await olaylar(env, gun, gun));
  if (!ots.length) return { gun, gonderilen: 0, not: 'uygulama yok' };
  const adlar = {}, anl = new Map(), okc = new Map();
  for (const o of ots) {
    const a = await tekBelge(env, 'anlaticilar/' + o.id);
    if (a?.ad) adlar[o.id] = a.ad;
    if (a?.uid) { if (!anl.has(a.uid)) anl.set(a.uid, []); anl.get(a.uid).push(o); }
    const k = await tekBelge(env, 'okcular/' + o.id);
    if (k?.uid) { if (!okc.has(k.uid)) okc.set(k.uid, []); okc.get(k.uid).push(o); }
  }
  const genel = genelMesaj(gun, ots, adlar);
  const on = test ? '[Test] ' : '', ek = { url: './#uygulama', tag: 'katilim-' + gun, tip: 'katilim', gun };
  let n = 0;
  for (const u of (await liste(env, 'users')).filter(u => u.onayli && u.rol !== 'hoca' && (!test || u.id === uid))) {
    const tercih = u.bildirimTercih || {};
    let m = null;
    if (anl.has(u.id) && (test || tercih.hatirlatma !== false)) m = anlaticiMesaj(gun, anl.get(u.id));
    else if (okc.has(u.id) && (test || tercih.hatirlatma !== false)) m = okcuMesaj(gun, okc.get(u.id), adlar);
    else if (test || tercih.katilim !== false) m = genelMesaj(gun, ots, adlar, u);
    if (m) n += await kisiyeGonder(env, u.id, { ...m, title: on + m.title, ...ek });
  }
  if (!test) await duyuru(env, { ...genel, url: './#uygulama', tur: 'katilim' });
  return { gun, gonderilen: n };
}

// ---- Kişisel hatırlatmalar ----
export async function hatirlatma(env) {
  const yarin = gunSonra(1), haftaya = gunSonra(7);
  // Cuma günü pazartesinin hatırlatması da gönderilir (hafta sonu çalışmaz)
  const yakin = trGun() === 5 ? [gunSonra(1), gunSonra(2), gunSonra(3)] : [yarin];
  const ev = (await olaylar(env, yakin[0], haftaya)).filter(e => yakin.includes(e.date) || e.date === haftaya);
  const kisiler = new Map((await liste(env, 'users')).filter(u => u.onayli && u.rol !== 'hoca').map(u => [u.id, u]));
  let n = 0;
  const gonder = async (uid, m, tag) => {
    const u = kisiler.get(uid);
    if (!u || u.bildirimTercih?.hatirlatma === false) return;
    n += await kisiyeGonder(env, uid, { ...m, tag });
  };
  // Seminerler: 1 hafta ve 1 gün önce
  for (const e of ev.filter(x => x.k === 'M' && x.uid && (x.date === haftaya || x.date === yarin))) {
    const kac = e.date === haftaya ? 7 : 1;
    await gonder(e.uid, seminerMesaj(e, kac), `seminer-${e.date}-${kac}`);
  }
  // Uygulama sınavı gözetmenleri: 1 hafta önce ve bir önceki iş günü
  const sinavGunleri = new Map();
  for (const e of ev.filter(x => x.k === 'S' && /uygulama sınav/i.test(x.topic || '')).sort((a, b) => (a.t || '').localeCompare(b.t || ''))) {
    const k = e.date + '|' + e.s + '|' + e.topic;
    if (!sinavGunleri.has(k)) sinavGunleri.set(k, []);
    sinavGunleri.get(k).push(e);
  }
  for (const ots of sinavGunleri.values()) {
    const e = { ...ots[0], t: ots.map(o => o.t).join(' ve '), g: '' }, kac = e.date === haftaya ? 7 : 1;
    const gruplar = (await tekBelge(env, 'sinavGruplari/' + ots[0].id))?.gruplar || [];
    const gonderildi = new Set();
    for (const o of ots) for (const a of await liste(env, 'gozetmenler', "AND json_extract(veri, '$.ev') = ?", o.id)) {
      if (gonderildi.has(a.uid)) continue; gonderildi.add(a.uid);
      await gonder(a.uid, gozetmenMesaj(e, a.grup, gruplar[a.grup]?.hoca ?? VARSAYILAN_HOCALAR[a.grup] ?? '', kac, e.date === yarin), `gozetmen-${ots[0].id}-${kac}`);
    }
  }
  // Anlatıcılar: 1 hafta sonraki uygulamalar (1 gün önceki hatırlatma katılım sorusuyla gider)
  const kisiye = new Map();
  for (const o of oturumlar(haftaya, ev)) {
    const a = await tekBelge(env, 'anlaticilar/' + o.id);
    if (!a?.uid) continue;
    if (!kisiye.has(a.uid)) kisiye.set(a.uid, []);
    kisiye.get(a.uid).push(o);
  }
  for (const [uid, l] of kisiye) await gonder(uid, anlaticiHaftaMesaj(haftaya, l), `anlatici-hafta-${haftaya}`);
  return { gonderilen: n };
}

// ---- Laboratuvar ve mutfak sorumluları: pazartesi "bu hafta", cuma "pazartesi başlıyor" ----
const GOREV = { lab: ['labSorumlu', '🧪', 'laboratuvar', './#lab'], mutfak: ['mutfakSorumlu', '🍳', 'mutfak', './#lab'] };
export async function labHatirlatma(env, { test = false, uid = null } = {}) {
  const g = trGun(), bugun = gunSonra(0);
  const pzt = g === 1 ? bugun : g === 5 ? gunSonra(3) : null;
  if (!pzt && !test) return { gonderilen: 0 };
  const hafta = pzt || gunSonra((8 - g) % 7 || 7);
  const uyeler = (await liste(env, 'users')).filter(u => u.onayli && u.rol !== 'hoca');
  const cuma = g === 5, sonuc = { hafta, gonderilen: 0 };
  for (const [tur, [kol, ikon, ad, url]] of Object.entries(GOREV)) {
    const kayit = await tekBelge(env, kol + '/' + hafta);
    if (!kayit?.kisiler?.length) continue;
    const kim = kayit.kisiler.map(k => ({ ad: k.ad, uid: kisiUid(k, uyeler) }));
    for (const k of kim) {
      if (!k.uid || (test && k.uid !== uid)) continue;
      const u = uyeler.find(x => x.id === k.uid);
      if (!test && u?.bildirimTercih?.hatirlatma === false) continue;
      const ortak = kim.filter(x => x !== k).map(x => x.ad).join(', ');
      sonuc.gonderilen += await kisiyeGonder(env, k.uid, {
        title: (test ? '[Test] ' : '') + (cuma ? `${ikon} Pazartesi ${ad} haftan başlıyor` : `${ikon} Bu hafta ${ad} sorumlususun`),
        body: (ortak ? 'Ortağın: ' + ortak + '. ' : '') + (kayit.not ? kayit.not + '. ' : '') + 'Kolay gelsin!', url, tag: tur + '-' + hafta
      });
    }
  }
  return sonuc;
}

// ---- Temizlik ----
// Silinen kayıtların izi, açık telefonlar silindiğini öğrensin diye tutulur; 30 günden eskileri atılır.
// Her gün sayacın değeri not edilir ("sayac-GÜN"), 30 gün önceki değerden eski izler silinir.
// Telefonu 30 günden uzun süredir eşitlenmemiş olan kişi her şeyi baştan indirir (sunucu "budama"ya bakar).
async function temizlik(env) {
  const sinirGun = gunSonra(-30);
  const eski = await env.DB.prepare("SELECT MAX(t) AS s FROM gonderilenler WHERE anahtar LIKE 'sayac-%' AND anahtar <= ?").bind('sayac-' + sinirGun).first();
  if (eski?.s) await env.DB.batch([
    env.DB.prepare('DELETE FROM belgeler WHERE silindi = 1 AND surum <= ?').bind(eski.s),
    env.DB.prepare('INSERT OR REPLACE INTO gonderilenler (anahtar, t) VALUES (?, ?)').bind('budama', eski.s)
  ]);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM oturumlar WHERE son < ?').bind(Date.now() - 180 * 864e5),
    env.DB.prepare("DELETE FROM gonderilenler WHERE anahtar NOT LIKE 'sayac-%' AND anahtar != 'budama' AND t < ?").bind(Date.now() - 60 * 864e5),
    env.DB.prepare("DELETE FROM gonderilenler WHERE anahtar LIKE 'sayac-%' AND anahtar < ?").bind('sayac-' + gunSonra(-60))
  ]);
  return { budanan: eski?.s || 0 };
}

export async function zamanli(env) {
  const bugun = gunSonra(0), g = trGun();
  await env.DB.prepare("INSERT OR IGNORE INTO gonderilenler (anahtar, t) VALUES (?, (SELECT n FROM sayac WHERE id = 1))").bind('sayac-' + bugun).run();
  const isler = [];
  if (g === 1 && await birKez(env, 'haftalik-' + bugun)) isler.push(['haftalik', haftalik]);
  if (g === 1 && await birKez(env, 'hoca-haftalik-' + bugun)) isler.push(['hocaHaftalik', hocaHaftalik]);
  if (g === 1 && await birKez(env, 'seminer-duyuru-' + bugun)) isler.push(['seminerDuyuru', seminerDuyuru]);
  if (g >= 0 && g <= 4 && await birKez(env, 'gunluk-' + bugun)) isler.push(['gunluk', gunluk]);
  if (g >= 1 && g <= 5 && await birKez(env, 'hatirlatma-' + bugun)) isler.push(['hatirlatma', hatirlatma]);
  if ((g === 1 || g === 5) && await birKez(env, 'lab-' + bugun)) isler.push(['labHatirlatma', labHatirlatma]);
  if (!temaDuyuruBitti && Date.now() >= TEMA_BAS) isler.push(['temaHaftasi', temaHaftasiDuyuru]);
  if (g === 0 && await birKez(env, 'temizlik-' + bugun)) isler.push(['temizlik', temizlik]);
  for (const [ad, is] of isler) {
    try { console.log(ad, JSON.stringify(await is(env))); }
    catch (e) { console.error(ad, e); }
  }
}
