// Ad + PIN ile giriş. E-posta yok. PIN, sunucudaki gizli "biber" ve kişiye özel tuzla özetlenir:
// veritabanı bir gün sızsa bile gizli anahtar olmadan PIN'ler denenemez.
import { belgeOku, HataIstek } from './depo.js';

const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const rastgele = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

// Eski uygulamadaki sadeleştirme ile aynı (büyük/küçük harf, Türkçe harf, boşluk farkı önemsiz)
export const adSade = ad => String(ad || '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i')
  .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, ' ').trim();
// Bölüm kodunun kimliği (eski uygulamadaki listeKimligi ile aynı sonuç)
export const kodKimligi = kod => sha256(('histoloji-liste:' + String(kod).trim().toLocaleLowerCase('tr')).trim().toLocaleLowerCase('tr'));

const DONGU = 10000; // gizli biber asıl korumayı sağlar; ücretsiz plandaki işlemci sınırı için makul
export async function pinOzet(env, pin, tuz) {
  if (!env.PIN_BIBERI) throw new HataIstek(500, 'Sunucu ayarı eksik (PIN_BIBERI)');
  const anahtar = await crypto.subtle.importKey('raw', enc.encode(env.PIN_BIBERI + ':' + pin), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(tuz), iterations: DONGU }, anahtar, 256);
  return hex(bit);
}
// Zamanlamaya dayalı tahmini önlemek için sabit süreli karşılaştırma
export function esit(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return f === 0;
}
export const pinGecerli = pin => /^\d{6}$/.test(String(pin || ''));

// ---- Oturum çerezi ----
const CEREZ = 'hp_oturum';
const OMUR = 180 * 24 * 3600; // 180 gün; her kullanımda uzar
export function cerezOku(req) {
  const c = req.headers.get('Cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + CEREZ + '=([a-f0-9]{64})'));
  return m ? m[1] : null;
}
export const cerezYaz = belirtec => `${CEREZ}=${belirtec}; Path=/; Max-Age=${OMUR}; HttpOnly; Secure; SameSite=Strict`;
export const cerezSil = () => `${CEREZ}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;

export async function oturumAc(env, uid) {
  const belirtec = rastgele(32);
  await env.DB.prepare('INSERT INTO oturumlar (ozet, uid, son) VALUES (?, ?, ?)').bind(await sha256(belirtec), uid, Date.now()).run();
  return belirtec;
}

// İsteği yapan kişi: { uid, profil, onayli, hoca, yonetici, kurucu } ya da null
export async function kimdir(env, req) {
  const belirtec = cerezOku(req);
  if (!belirtec) return null;
  const ozet = await sha256(belirtec);
  const o = await env.DB.prepare('SELECT uid, son FROM oturumlar WHERE ozet = ?').bind(ozet).first();
  if (!o) return null;
  if (Date.now() - o.son > OMUR * 1000) { await env.DB.prepare('DELETE FROM oturumlar WHERE ozet = ?').bind(ozet).run(); return null; }
  // Son kullanım zamanını en fazla günde bir güncelle
  if (Date.now() - o.son > 86400000) await env.DB.prepare('UPDATE oturumlar SET son = ? WHERE ozet = ?').bind(Date.now(), ozet).run();
  return benOlustur(env, o.uid, ozet);
}
export async function benOlustur(env, uid, ozet = null) {
  const profil = await belgeOku(env, 'users/' + uid);
  const pub = await belgeOku(env, 'config/public');
  const onay = profil?.onayli === true, hoca = onay && profil.rol === 'hoca';
  // Öğretim üyesi (hoca) onaylı olsa da asistan verilerini göremez: onayli yalnızca asistan ve yöneticiler için doğrudur
  return { uid, ozet, profil, onayli: onay && !hoca, hoca, yonetici: onay && profil.rol === 'yonetici', kurucu: pub?.kurucu === uid };
}

// Hatalı PIN denemelerine karşı: 5 hatada 15 dk, sonrasında her hatada katlanarak artan kilit
export async function hataliDeneme(env, hesap) {
  const n = hesap.hatali + 1;
  const kilit = n >= 5 ? Date.now() + Math.min(15 * 60000 * 2 ** (n - 5), 24 * 3600000) : 0;
  await env.DB.prepare('UPDATE hesaplar SET hatali = ?, kilit = ? WHERE uid = ?').bind(n, kilit, hesap.uid).run();
}
