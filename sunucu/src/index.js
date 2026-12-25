// HistoApp sunucusu (Cloudflare Worker). /api/* isteklerini karşılar; geri kalan her şey site dosyalarıdır.
import { yaz, esitle, oku, belgeOku, HataIstek } from './depo.js';
import {
  adSade, kodKimligi, pinOzet, pinGecerli, esit, rastgele, oturumAc, kimdir, benOlustur, hataliDeneme,
  cerezYaz, cerezSil
} from './kimlik.js';
import { zamanli, haftalik, gunluk, seminerDuyuru, herkeseDuyuru, hocaHaftalik, temaHaftasiDuyuru } from './zamanli.js';
import { kisiyeGonder, pushGonderAyrinti } from './push.js';
import { disaAktar } from './yedek.js';
import { quizDurumu, quizTahmin } from './quiz.js';

const json = (veri, durum = 200, basliklar = {}) => new Response(JSON.stringify(veri), {
  status: durum, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...basliklar }
});
const zaman = () => ({ __s: 'zaman' });

// Cihazdan sadece "iPhone · Safari" gibi kısa bir etiket saklanır; tarayıcı bilgisinin tamamı tutulmaz
const ETIKET = /^(iPhone|iPad|Android|Windows|Mac|Linux)?( · )?(Samsung Internet|Edge|Opera|Firefox|Chrome|Safari)?$/;
export function cihazEtiketi(ua) {
  ua = String(ua || '').slice(0, 300);
  if (ETIKET.test(ua)) return ua;
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const tr = /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /EdgA?\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [os, tr].filter(Boolean).join(' · ');
}

// Bir kerelik gizlilik temizliği: gizli doğum günlerini kullanıcı belgesinden ayır, cihaz bilgisini kısalt
let gocBitti = false;
async function gizlilikGocu(env) {
  if (gocBitti) return;
  const r = await env.DB.prepare('INSERT OR IGNORE INTO gonderilenler (anahtar, t) VALUES (?, ?)').bind('goc-gizlilik-v1', Date.now()).run();
  gocBitti = true;
  if (!r.meta.changes) return;
  try {
    const q = await env.DB.prepare("SELECT yol, veri FROM belgeler WHERE grup = 'users' AND silindi = 0").all();
    const islemler = [];
    for (const row of q.results) {
      const u = JSON.parse(row.veri), uid = row.yol.split('/').pop();
      if (u.dogumGoster === false && (u.dogumGun != null || u.dogumAy != null)) {
        const { dogumGun, dogumAy, ...kalan } = u;
        islemler.push({ t: 'set', yol: row.yol, veri: kalan });
        if (Number.isInteger(dogumGun) && Number.isInteger(dogumAy)) islemler.push({ t: 'set', yol: 'gizli/' + uid, veri: { dogumGun, dogumAy } });
      }
    }
    if (islemler.length) await yaz(env, null, islemler, { kuralsiz: true });
    const ab = await env.DB.prepare('SELECT endpoint, cihaz FROM aboneler').all();
    for (const a of ab.results) { const e = cihazEtiketi(a.cihaz); if (e !== a.cihaz) await env.DB.prepare('UPDATE aboneler SET cihaz = ? WHERE endpoint = ?').bind(e, a.endpoint).run(); }
  } catch (e) {
    console.error('gizlilik göçü', e);
    await env.DB.prepare('DELETE FROM gonderilenler WHERE anahtar = ?').bind('goc-gizlilik-v1').run(); gocBitti = false;
  }
}

// Ad tamamen büyük ya da küçük harfle yazıldıysa her kelimenin ilk harfi büyük olur: "EZGİ ÖZDEN" → "Ezgi Özden"
const adDuzelt = ad => {
  const a = String(ad || '').trim().replace(/\s+/g, ' ');
  if (a !== a.toLocaleUpperCase('tr') && a !== a.toLocaleLowerCase('tr')) return a;
  return a.split(' ').map(k => k.toLocaleLowerCase('tr').replace(/^./, h => h.toLocaleUpperCase('tr'))).join(' ');
};
// Bir kerelik: hesaplardaki tamamı büyük/küçük harfli adları düzelt (anlatıcı/okçu kayıtlarındaki ad da)
let adGocBitti = false;
async function adGocu(env) {
  if (adGocBitti) return;
  adGocBitti = true;
  const r = await env.DB.prepare('INSERT OR IGNORE INTO gonderilenler (anahtar, t) VALUES (?, ?)').bind('goc-ad-harf-v1', Date.now()).run();
  if (!r.meta.changes) return;
  try {
    const q = await env.DB.prepare("SELECT yol, veri FROM belgeler WHERE grup IN ('users', 'anlaticilar', 'okcular') AND silindi = 0").all();
    const yeni = new Map(), islemler = [];
    for (const row of q.results) if (row.yol.startsWith('users/')) {
      const u = JSON.parse(row.veri), d = adDuzelt(u.ad);
      if (u.ad && d !== u.ad) { yeni.set(row.yol.slice(6), d); islemler.push({ t: 'update', yol: row.yol, veri: { ad: d } }); }
    }
    for (const row of q.results) if (!row.yol.startsWith('users/')) {
      const k = JSON.parse(row.veri); if (k.uid && yeni.has(k.uid) && k.ad !== yeni.get(k.uid)) islemler.push({ t: 'update', yol: row.yol, veri: { ad: yeni.get(k.uid) } });
    }
    if (islemler.length) await yaz(env, null, islemler, { kuralsiz: true });
  } catch (e) {
    console.error('ad göçü', e);
    await env.DB.prepare('DELETE FROM gonderilenler WHERE anahtar = ?').bind('goc-ad-harf-v1').run(); adGocBitti = false;
  }
}

// Yeni kayıt onay bekliyor: yöneticilerin telefonuna bildirim. Hata olursa kayıt yine de tamamlanır.
async function yoneticilereHaber(env, ad) {
  try {
    const q = await env.DB.prepare("SELECT yol FROM belgeler WHERE grup = 'users' AND silindi = 0 AND json_extract(veri, '$.rol') = 'yonetici' AND json_extract(veri, '$.onayli') = 1").all();
    for (const r of q.results) await kisiyeGonder(env, r.yol.split('/').pop(), { title: '👤 Yeni kayıt: ' + ad, body: 'Onayını bekliyor. Yönetim > Yapılacak sekmesinden onaylayabilirsin.', url: './#yonetim', tag: 'yeni-kayit-' + ad });
  } catch (e) { console.error('yeni kayıt bildirimi', e); }
}

const YOLLAR = {
  async 'GET /api/ben'(env, req) {
    const ben = await kimdir(env, req);
    const pub = await belgeOku(env, 'config/public');
    return json({ kurulu: !!pub, ben: ben && { uid: ben.uid, profil: ben.profil } });
  },

  async 'POST /api/kayit'(env, req, govde) {
    const ad = adDuzelt(govde.ad);
    const { pin, kod } = govde;
    if (ad.length < 3 || ad.length > 60 || !adSade(ad)) throw new HataIstek(400, 'Adını ve soyadını yaz.');
    if (!pinGecerli(pin)) throw new HataIstek(400, 'PIN 6 haneli bir sayı olmalı.');
    const kurulu = !!(await belgeOku(env, 'config/public'));
    const kid = await kodKimligi(kod || '');
    if (kurulu) {
      if (!(await belgeOku(env, 'kodlar/' + kid))) throw new HataIstek(403, 'Bölüm kodu yanlış.');
    } else if (String(kod || '').trim().length < 6) throw new HataIstek(400, 'Bölüm kodu en az 6 karakter olmalı.');

    const uid = rastgele(14), tuz = rastgele(16);
    try {
      await env.DB.prepare('INSERT INTO hesaplar (uid, ad_anahtar, pin_ozet, tuz, olusturma) VALUES (?, ?, ?, ?, ?)')
        .bind(uid, adSade(ad), await pinOzet(env, pin, tuz), tuz, Date.now()).run();
    } catch (e) {
      if (String(e).includes('UNIQUE')) throw new HataIstek(409, 'Bu adla bir kayıt zaten var. Giriş yapmayı dene.');
      throw e;
    }
    const dogum = {};
    const dg = Number(govde.dogumGun), da = Number(govde.dogumAy);
    const dogumVar = Number.isInteger(dg) && Number.isInteger(da) && dg >= 1 && dg <= 31 && da >= 1 && da <= 12, goster = govde.dogumGoster !== false;
    if (dogumVar) Object.assign(dogum, goster ? { dogumGun: dg, dogumAy: da, dogumGoster: true } : { dogumGoster: false });
    const profil = { ad, rol: kurulu ? (govde.hoca === true ? 'hoca' : 'asistan') : 'yonetici', onayli: !kurulu, masa: null, seminerSira: null, kayit: zaman(), ...dogum };
    const islemler = [{ t: 'create', yol: 'users/' + uid, veri: profil }];
    if (dogumVar && !goster) islemler.push({ t: 'set', yol: 'gizli/' + uid, veri: { dogumGun: dg, dogumAy: da } });
    if (!kurulu) islemler.push(
      { t: 'create', yol: 'config/public', veri: { kurucu: uid } },
      { t: 'set', yol: 'kodlar/' + kid, veri: { t: zaman() } },
      { t: 'set', yol: 'config/uye', veri: { kid } });
    try { await yaz(env, null, islemler, { kuralsiz: true }); }
    catch (e) { await env.DB.prepare('DELETE FROM hesaplar WHERE uid = ?').bind(uid).run(); throw e; }
    if (kurulu) await yoneticilereHaber(env, govde.hoca === true ? ad + ' (öğretim üyesi)' : ad);
    const belirtec = await oturumAc(env, uid);
    return json({ uid }, 200, { 'Set-Cookie': cerezYaz(belirtec) });
  },

  async 'POST /api/giris'(env, req, govde) {
    const { pin, kod } = govde;
    const hata = () => new HataIstek(401, 'Ad ya da PIN yanlış.');
    if (!pinGecerli(pin)) throw hata();
    const h = await env.DB.prepare('SELECT * FROM hesaplar WHERE ad_anahtar = ?').bind(adSade(govde.ad)).first();
    if (!h) { await pinOzet(env, pin, 'yok'); throw hata(); } // süre farkından adın var olup olmadığı anlaşılmasın
    if (h.kilit > Date.now()) throw new HataIstek(429, `Çok fazla hatalı deneme. ${Math.ceil((h.kilit - Date.now()) / 60000)} dakika sonra tekrar dene.`);
    if (!h.pin_ozet) {
      // Eski sistemden gelen ya da PIN'i sıfırlanan kişi: bölüm koduyla yeni PIN'ini belirler
      if (!kod) return json({ kodGerek: true, mesaj: 'İlk girişin: bölüm kodunu da yaz, yazdığın PIN kaydedilecek.' }, 409);
      if (!(await belgeOku(env, 'kodlar/' + await kodKimligi(kod)))) { await hataliDeneme(env, h); throw new HataIstek(403, 'Bölüm kodu yanlış.'); }
      const tuz = rastgele(16);
      await env.DB.prepare('UPDATE hesaplar SET pin_ozet = ?, tuz = ?, hatali = 0, kilit = 0 WHERE uid = ?').bind(await pinOzet(env, pin, tuz), tuz, h.uid).run();
    } else {
      if (!esit(await pinOzet(env, pin, h.tuz), h.pin_ozet)) { await hataliDeneme(env, h); throw hata(); }
      if (h.hatali) await env.DB.prepare('UPDATE hesaplar SET hatali = 0, kilit = 0 WHERE uid = ?').bind(h.uid).run();
    }
    const belirtec = await oturumAc(env, h.uid);
    return json({ uid: h.uid }, 200, { 'Set-Cookie': cerezYaz(belirtec) });
  },

  async 'POST /api/cikis'(env, req) {
    const ben = await kimdir(env, req);
    if (ben) await env.DB.prepare('DELETE FROM oturumlar WHERE ozet = ?').bind(ben.ozet).run();
    return json({ tamam: true }, 200, { 'Set-Cookie': cerezSil() });
  },

  async 'POST /api/pin'(env, req, govde, ben) {
    if (!ben) throw new HataIstek(401, 'Giriş yapmalısın.');
    if (!pinGecerli(govde.yeni)) throw new HataIstek(400, 'Yeni PIN 6 haneli bir sayı olmalı.');
    const h = await env.DB.prepare('SELECT * FROM hesaplar WHERE uid = ?').bind(ben.uid).first();
    if (!h || !h.pin_ozet || !esit(await pinOzet(env, govde.eski, h.tuz), h.pin_ozet)) { if (h) await hataliDeneme(env, h); throw new HataIstek(403, 'Mevcut PIN yanlış.'); }
    const tuz = rastgele(16);
    await env.DB.batch([
      env.DB.prepare('UPDATE hesaplar SET pin_ozet = ?, tuz = ?, hatali = 0, kilit = 0 WHERE uid = ?').bind(await pinOzet(env, govde.yeni, tuz), tuz, ben.uid),
      env.DB.prepare('DELETE FROM oturumlar WHERE uid = ? AND ozet != ?').bind(ben.uid, ben.ozet) // diğer cihazlardan çıkış
    ]);
    return json({ tamam: true });
  },

  // Hesabı tamamen siler: giriş bilgisi, oturumlar, bildirim abonelikleri, profil, gizli doğum günü,
  // katılım yanıtları ve quiz oyunları. Kişi kendi hesabını PIN'iyle, yönetici başkasınınkini siler.
  async 'POST /api/hesap-sil'(env, req, govde, ben) {
    if (!ben) throw new HataIstek(401, 'Giriş yapmalısın.');
    const uid = String(govde.uid || ben.uid), kendi = uid === ben.uid;
    if (!kendi && !ben.yonetici) throw new HataIstek(403, 'Bu işlem için yönetici olmalısın.');
    if (kendi) {
      const h = await env.DB.prepare('SELECT * FROM hesaplar WHERE uid = ?').bind(uid).first();
      if (!h || !h.pin_ozet || !esit(await pinOzet(env, String(govde.pin || ''), h.tuz), h.pin_ozet)) { if (h) await hataliDeneme(env, h); throw new HataIstek(403, 'PIN yanlış.'); }
      if (ben.yonetici) {
        const y = await env.DB.prepare("SELECT COUNT(*) AS n FROM belgeler WHERE grup = 'users' AND silindi = 0 AND json_extract(veri, '$.rol') = 'yonetici'").first();
        if ((y?.n || 0) <= 1) throw new HataIstek(409, 'Tek yönetici sensin. Önce başka birini yönetici yap.');
      }
    }
    const q = await env.DB.prepare(`SELECT yol FROM belgeler WHERE silindi = 0 AND (yol IN (?, ?)
      OR (yol LIKE 'quizOyun/%' AND substr(yol, -length(?)) = ?) OR (yol LIKE 'katilim/%/kisiler/%' AND substr(yol, -length(?)) = ?))`)
      .bind('users/' + uid, 'gizli/' + uid, '_' + uid, '_' + uid, '/' + uid, '/' + uid).all();
    if (q.results.length) await yaz(env, null, q.results.map(r => ({ t: 'delete', yol: r.yol })), { kuralsiz: true });
    await env.DB.batch([
      env.DB.prepare('DELETE FROM hesaplar WHERE uid = ?').bind(uid),
      env.DB.prepare('DELETE FROM oturumlar WHERE uid = ?').bind(uid),
      env.DB.prepare('DELETE FROM aboneler WHERE uid = ?').bind(uid)
    ]);
    return json({ tamam: true, silinen: q.results.length }, 200, kendi ? { 'Set-Cookie': cerezSil() } : {});
  },

  // Yönetici, PIN'ini unutan kişinin PIN'ini sıfırlar; kişi bir sonraki girişte bölüm koduyla yenisini belirler
  async 'POST /api/pin-sifirla'(env, req, govde, ben) {
    if (!ben?.yonetici) throw new HataIstek(403, 'Bu işlem için yönetici olmalısın.');
    await env.DB.batch([
      env.DB.prepare('UPDATE hesaplar SET pin_ozet = NULL, tuz = NULL, hatali = 0, kilit = 0 WHERE uid = ?').bind(String(govde.uid)),
      env.DB.prepare('DELETE FROM oturumlar WHERE uid = ?').bind(String(govde.uid))
    ]);
    return json({ tamam: true });
  },

  async 'POST /api/esitle'(env, req, govde, ben) {
    return new Response(await esitle(env, ben, Number(govde.since) || 0), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  },
  async 'POST /api/oku'(env, req, govde, ben) {
    return json(await oku(env, ben, govde));
  },
  async 'POST /api/yaz'(env, req, govde, ben) {
    if (!ben) throw new HataIstek(401, 'Giriş yapmalısın.');
    const { surum, sonuc } = await yaz(env, ben, govde.islemler);
    // Kişi kayıtlarındaki değişikliklerin giriş bilgilerine yansıması
    for (const [yol, v] of sonuc) {
      const m = yol.match(/^users\/([^/]+)$/);
      if (!m) continue;
      if (!v) await env.DB.batch(['hesaplar', 'oturumlar', 'aboneler'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE uid = ?`).bind(m[1])));
      else if (v.ad) await env.DB.prepare('UPDATE hesaplar SET ad_anahtar = ? WHERE uid = ?').bind(adSade(v.ad), m[1]).run().catch(() => { });
    }
    return json({ surum, belgeler: [...sonuc].filter(([y]) => !y.includes('/photos/')) });
  },

  async 'POST /api/abone'(env, req, govde, ben) {
    if (!ben) throw new HataIstek(401, 'Giriş yapmalısın.');
    const a = govde.abonelik;
    if (!a?.endpoint || !/^https:\/\//.test(a.endpoint) || !a.keys?.p256dh || !a.keys?.auth) throw new HataIstek(400, 'Geçersiz abonelik');
    await env.DB.prepare(`INSERT INTO aboneler (endpoint, uid, abonelik, cihaz, t) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET uid = excluded.uid, abonelik = excluded.abonelik, cihaz = excluded.cihaz, t = excluded.t`)
      .bind(a.endpoint, ben.uid, JSON.stringify({ endpoint: a.endpoint, keys: a.keys }), cihazEtiketi(govde.cihaz), Date.now()).run();
    return json({ tamam: true });
  },
  async 'POST /api/abone-sil'(env, req, govde, ben) {
    if (ben) await env.DB.prepare('DELETE FROM aboneler WHERE endpoint = ? AND uid = ?').bind(String(govde.endpoint || ''), ben.uid).run();
    return json({ tamam: true });
  },
  async 'GET /api/vapid'(env) {
    return json({ anahtar: env.VAPID_PUBLIC || null });
  },

  // Yedekten geri yükleme (sadece GitHub'daki geri yükleme görevi, gizli anahtarla). Var olan belgelerin üstüne yazar.
  async 'POST /api/ice-aktar'(env, req, govde) {
    const a = req.headers.get('Authorization') || '';
    if (!env.GOREV_ANAHTARI || !esit(a, 'Bearer ' + env.GOREV_ANAHTARI)) throw new HataIstek(403, 'Yetkisiz');
    const belgeler = Object.entries(govde.belgeler || {});
    if (belgeler.length) await yaz(env, null, belgeler.map(([yol, veri]) => ({ t: 'set', yol, veri })), { kuralsiz: true });
    let hesap = 0, cakisan = [];
    for (const h of govde.hesaplar || []) {
      const r = await env.DB.prepare(`INSERT INTO hesaplar (uid, ad_anahtar, pin_ozet, tuz, olusturma) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(uid) DO UPDATE SET ad_anahtar = excluded.ad_anahtar, pin_ozet = COALESCE(excluded.pin_ozet, hesaplar.pin_ozet), tuz = COALESCE(excluded.tuz, hesaplar.tuz)`)
        .bind(h.uid, h.ad_anahtar, h.pin_ozet || null, h.tuz || null, h.olusturma || Date.now()).run().catch(e => { cakisan.push(h.ad_anahtar); return null; });
      if (r) hesap++;
    }
    return json({ belge: belgeler.length, hesap, cakisan });
  },

  // Yönetici için: kimin hangi cihazda bildirimi açık (abonelik adresleri ve anahtarları gönderilmez)
  async 'POST /api/bildirim-durumu'(env, req, govde, ben) {
    if (!ben?.yonetici) throw new HataIstek(403, 'Bu işlem için yönetici olmalısın.');
    const q = await env.DB.prepare('SELECT uid, endpoint, cihaz, t FROM aboneler ORDER BY t DESC').all();
    const sonuc = {};
    for (const r of q.results || []) {
      let servis = ''; try { servis = new URL(r.endpoint).hostname; } catch (e) { }
      (sonuc[r.uid] ||= []).push({ cihaz: r.cihaz || '', servis, t: r.t });
    }
    return json({ aboneler: sonuc });
  },

  // Günün preparatı
  async 'POST /api/quiz'(env, req, govde, ben) {
    if (!ben?.onayli) throw new HataIstek(403, 'Giriş yapmalısın.');
    return json(await quizDurumu(env, ben, govde.gun ? String(govde.gun) : ''));
  },
  async 'POST /api/quiz-tahmin'(env, req, govde, ben) {
    if (!ben?.onayli) throw new HataIstek(403, 'Giriş yapmalısın.');
    return json(await quizTahmin(env, ben, govde.tahmin, govde.gun ? String(govde.gun) : ''));
  },

  // Yönetici herkese duyuru gönderir (bildirim + 🔔 kutusu)
  async 'POST /api/duyuru-gonder'(env, req, govde, ben) {
    if (!ben?.yonetici) throw new HataIstek(403, 'Bu işlem için yönetici olmalısın.');
    const title = String(govde.title || '').trim(), body = String(govde.body || '').trim();
    if (!title || title.length > 80) throw new HataIstek(400, 'Başlık 1–80 karakter olmalı.');
    if (body.length > 600) throw new HataIstek(400, 'Metin en fazla 600 karakter olabilir.');
    return json(await herkeseDuyuru(env, { title, body }));
  },

  // Yönetici bir kişinin bütün cihazlarına deneme bildirimi gönderir; her cihaz için sonucu döndürür
  async 'POST /api/kisiye-deneme'(env, req, govde, ben) {
    if (!ben?.yonetici) throw new HataIstek(403, 'Bu işlem için yönetici olmalısın.');
    const uid = String(govde.uid || '');
    const q = await env.DB.prepare('SELECT endpoint, abonelik, cihaz FROM aboneler WHERE uid = ?').bind(uid).all();
    const sonuclar = [];
    for (const r of q.results || []) {
      const s = await pushGonderAyrinti(env, JSON.parse(r.abonelik), { title: '🔔 Deneme bildirimi', body: 'Bildirimler bu cihazda çalışıyor.', url: './#profil', tag: 'deneme' });
      if (s.sonuc === 'gecersiz') await env.DB.prepare('DELETE FROM aboneler WHERE endpoint = ?').bind(r.endpoint).run();
      sonuclar.push({ cihaz: r.cihaz || '', ...s });
    }
    return json({ sonuclar });
  },

  // Yönetici kendine deneme bildirimi gönderir: düz deneme ya da bu haftanın/yarının gerçek mesajı
  async 'POST /api/test-bildirim'(env, req, govde, ben) {
    if (!ben?.yonetici) throw new HataIstek(403, 'Bu işlem için yönetici olmalısın.');
    if (govde.tur === 'haftalik') return json(await haftalik(env, { test: true, uid: ben.uid }));
    if (govde.tur === 'hoca' && govde.uid) return json(await hocaHaftalik(env, { test: true, uid: String(govde.uid), alici: ben.uid }));
    if (govde.tur === 'seminer') return json(await seminerDuyuru(env, { test: true, uid: ben.uid }));
    if (govde.tur === 'gunluk') return json(await gunluk(env, { test: true, uid: ben.uid, gun: govde.gun || null }));
    const n = await kisiyeGonder(env, ben.uid, { title: '🔔 Deneme bildirimi', body: 'Bildirimler bu cihazda çalışıyor.', url: './#profil', tag: 'deneme' });
    return json({ gonderilen: n });
  },

  // GitHub'daki görevlerin (ders programı kontrolü) sunucuya yazması ve yöneticilere bildirim göndermesi
  async 'POST /api/gorev'(env, req, govde) {
    const a = req.headers.get('Authorization') || '';
    if (!env.GOREV_ANAHTARI || !esit(a, 'Bearer ' + env.GOREV_ANAHTARI)) throw new HataIstek(403, 'Yetkisiz');
    const ilk = Date.now();
    if (govde.islemler?.length) await yaz(env, null, govde.islemler, { kuralsiz: true });
    let gonderilen = 0;
    if (govde.yoneticilere?.title) {
      const q = await env.DB.prepare("SELECT yol FROM belgeler WHERE grup = 'users' AND silindi = 0 AND json_extract(veri, '$.rol') = 'yonetici' AND json_extract(veri, '$.onayli') = 1").all();
      for (const r of q.results) gonderilen += await kisiyeGonder(env, r.yol.split('/')[1], { url: './#yonetim', tag: 'program', ...govde.yoneticilere });
    }
    return json({ tamam: true, gonderilen, sure: Date.now() - ilk });
  },

  // Haftalık yedek için tüm verinin dışa aktarımı (sadece GitHub'daki yedek görevi, gizli anahtarla)
  async 'GET /api/yedek'(env, req) {
    const url = new URL(req.url);
    const a = req.headers.get('Authorization') || '';
    if (!env.GOREV_ANAHTARI || !esit(a, 'Bearer ' + env.GOREV_ANAHTARI)) throw new HataIstek(403, 'Yetkisiz');
    return new Response(await disaAktar(env, url.searchParams.get('sonra') || ''), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    ctx.waitUntil(temaHaftasiDuyuru(env).then(r => r && console.log('temaHaftasi', JSON.stringify(r))).catch(e => console.error('temaHaftasi', e)));
    // Program ve preparat dosyaları sadece giriş yapmış, onaylı üyelere
    if (url.pathname.startsWith('/data/')) {
      const ben = await kimdir(env, req);
      if (!ben?.onayli && !ben?.hoca) return json({ hata: 'Giriş yapmalısın.' }, 401);
      const r = await env.ASSETS.fetch(req);
      const yanit = new Response(r.body, r);
      yanit.headers.set('Cache-Control', 'private, no-cache');
      return yanit;
    }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!gocBitti) await gizlilikGocu(env);
    if (!adGocBitti) await adGocu(env);
    const yol = YOLLAR[`${req.method} ${url.pathname}`];
    if (!yol) return json({ hata: 'Bulunamadı' }, 404);
    try {
      let govde = {};
      if (req.method === 'POST') {
        // Başka sitelerden gönderilen sahte istekleri engelle
        if (req.headers.get('X-HistoApp') !== '1') throw new HataIstek(403, 'Geçersiz istek');
        const metin = await req.text();
        if (metin.length > 3_000_000) throw new HataIstek(413, 'İstek çok büyük');
        govde = metin ? JSON.parse(metin) : {};
      }
      const ben = ['POST /api/kayit', 'POST /api/giris', 'GET /api/ben', 'POST /api/cikis', 'GET /api/yedek', 'GET /api/vapid', 'POST /api/ice-aktar', 'POST /api/gorev'].includes(`${req.method} ${url.pathname}`)
        ? null : await kimdir(env, req);
      return await yol(env, req, govde, ben);
    } catch (e) {
      if (e instanceof HataIstek) return json({ hata: e.message }, e.durum);
      if (e instanceof SyntaxError) return json({ hata: 'Geçersiz istek' }, 400);
      console.error(e);
      return json({ hata: 'Sunucu hatası' }, 500);
    }
  },
  async scheduled(olay, env, ctx) {
    ctx.waitUntil(gizlilikGocu(env).then(() => zamanli(env, olay)));
  }
};
