// Standart Web Push (RFC 8291 şifreleme + RFC 8292 VAPID). Google'ın bildirim servisine bağımlılık yok;
// Apple, Google ve Mozilla'nın push sunucularına doğrudan gönderir.
const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uCoz = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
const birlestir = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

async function hkdf(tuz, ikm, bilgi, uzunluk) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: tuz, info: bilgi }, k, uzunluk * 8));
}

let imzaAnahtari = null;
async function vapidBasligi(env, endpoint) {
  const pub = b64uCoz(env.VAPID_PUBLIC);
  if (!imzaAnahtari) imzaAnahtari = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: env.VAPID_PRIVATE, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const bas = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const govde = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUB || 'https://app.histoapp.workers.dev' })));
  const imza = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, imzaAnahtari, enc.encode(bas + '.' + govde));
  return `vapid t=${bas}.${govde}.${b64u(imza)}, k=${env.VAPID_PUBLIC}`;
}

async function sifrele(abonelik, mesaj) {
  const uaPub = b64uCoz(abonelik.keys.p256dh), yetki = b64uCoz(abonelik.keys.auth);
  const gecici = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', gecici.publicKey));
  const uaAnahtar = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ortak = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaAnahtar }, gecici.privateKey, 256));
  const ikm = await hkdf(yetki, ortak, birlestir(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const tuz = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(tuz, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(tuz, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const sifreli = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, birlestir(enc.encode(mesaj), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return birlestir(tuz, rs, new Uint8Array([asPub.length]), asPub, sifreli);
}

// Tek bir aboneliğe gönderir. Dönüş: 'tamam' | 'gecersiz' (abonelik silinmeli) | 'hata'
export async function pushGonder(env, abonelik, veri) { return (await pushGonderAyrinti(env, abonelik, veri)).sonuc; }

// Aynısı, ayrıntılı: { sonuc, durum (push servisinin HTTP yanıtı), aciklama }
export async function pushGonderAyrinti(env, abonelik, veri) {
  try {
    const govde = await sifrele(abonelik, JSON.stringify(veri));
    const r = await fetch(abonelik.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidBasligi(env, abonelik.endpoint),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
        TTL: '43200', Urgency: 'high', ...(veri.tag ? { Topic: veri.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {})
      },
      body: govde
    });
    const aciklama = r.ok ? '' : (await r.text().catch(() => '')).slice(0, 200);
    if (!r.ok) console.error('push', r.status, aciklama);
    if (r.status === 404 || r.status === 410) return { sonuc: 'gecersiz', durum: r.status, aciklama };
    return { sonuc: r.ok ? 'tamam' : 'hata', durum: r.status, aciklama };
  } catch (e) { console.error('push', e); return { sonuc: 'hata', durum: 0, aciklama: String(e?.message || e).slice(0, 200) }; }
}

// Bir kişinin bütün cihazlarına gönderir; geçersiz abonelikleri temizler
export async function kisiyeGonder(env, uid, veri) {
  const q = await env.DB.prepare('SELECT endpoint, abonelik FROM aboneler WHERE uid = ?').bind(uid).all();
  let n = 0;
  for (const r of q.results) {
    const s = await pushGonder(env, JSON.parse(r.abonelik), veri);
    if (s === 'tamam') n++;
    else if (s === 'gecersiz') await env.DB.prepare('DELETE FROM aboneler WHERE endpoint = ?').bind(r.endpoint).run();
  }
  return n;
}
