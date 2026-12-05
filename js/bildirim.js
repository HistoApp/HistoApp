import { state } from './util.js';
import { ready, hesap } from './veri.js';

// Sunucunun herkese açık bildirim anahtarı (ilk ihtiyaçta sorulur)
let vapid = null;
const vapidAl = async () => (vapid ??= (await hesap.vapid()).anahtar);
const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Sunucuya tarayıcı bilgisinin tamamı değil, sadece "iPhone · Safari" gibi kısa bir etiket gider
function cihazEtiketi(ua = navigator.userAgent) {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const tr = /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /EdgA?\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [os, tr].filter(Boolean).join(' · ');
}

// Bu cihazda bildirimlerin durumu: 'acik', 'kapali', 'engelli', 'ios-ana-ekran', 'desteklenmiyor', 'ayar-yok'
export function durum() {
  if (!ready) return 'ayar-yok';
  if (isIOS && !standalone) return 'ios-ana-ekran';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'desteklenmiyor';
  if (Notification.permission === 'denied') return 'engelli';
  let kayitli = false;
  try { kayitli = !!localStorage.getItem('hp-push-adres'); } catch (e) { }
  return Notification.permission === 'granted' && kayitli ? 'acik' : 'kapali';
}

export async function bildirimAc() {
  const d = durum();
  if (d !== 'kapali' && d !== 'acik') return d;
  const izin = await Notification.requestPermission();
  if (izin !== 'granted') return izin === 'denied' ? 'engelli' : 'kapali';
  const anahtar = await vapidAl();
  if (!anahtar) return 'ayar-yok';
  const reg = await navigator.serviceWorker.ready;
  let ab = await reg.pushManager.getSubscription();
  if (!ab) ab = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(anahtar) });
  await hesap.abone(ab.toJSON(), cihazEtiketi());
  try { localStorage.setItem('hp-push-adres', ab.endpoint); } catch (e) { }
  return 'acik';
}

export async function bildirimKapat() {
  try { localStorage.removeItem('hp-push-adres'); } catch (e) { }
  try {
    const ab = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (ab) { await hesap.aboneSil(ab.endpoint).catch(() => { }); await ab.unsubscribe(); }
  } catch (e) { }
  return 'kapali';
}

// Bildirimler açıksa aboneliği sunucuda tazeler (telefon adresi değişmiş olabilir)
export async function aboneligiTazele() {
  if (durum() !== 'acik') return;
  try {
    const ab = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (ab) await hesap.abone(ab.toJSON(), cihazEtiketi());
    else localStorage.removeItem('hp-push-adres');
  } catch (e) { }
}

export const DURUM_METNI = {
  'acik': 'Bu cihazda bildirimler açık.',
  'kapali': 'Bu cihazda bildirimler kapalı.',
  'engelli': 'Bildirim izni reddedilmiş. Telefonun ayarlarından bu site/uygulama için bildirimlere izin verip tekrar dene.',
  'ios-ana-ekran': "iPhone'da bildirim alabilmek için uygulamayı önce ana ekrana eklemelisin: Safari'de Paylaş → Ana Ekrana Ekle. Sonra uygulamayı ana ekrandaki ikondan açıp buraya tekrar gel.",
  'desteklenmiyor': 'Bu tarayıcı bildirimleri desteklemiyor. Android\'de Chrome, iPhone\'da ana ekrana eklenmiş uygulama kullan.',
  'ayar-yok': 'Bildirimler henüz kurulmadı.'
};
