// Yedek dosyasını (eski Firebase yedeği ya da yeni yedek) sunucuya yükler.
// Kullanım: SUNUCU=https://... GOREV_ANAHTARI=... node scripts/ice-aktar.mjs yedek.json.gz [--dene]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const [dosya, bayrak] = process.argv.slice(2);
const dene = bayrak === '--dene';
const { SUNUCU, GOREV_ANAHTARI } = process.env;
if (!dosya || (!dene && (!SUNUCU || !GOREV_ANAHTARI))) { console.error('Kullanım: SUNUCU=… GOREV_ANAHTARI=… node scripts/ice-aktar.mjs yedek.json.gz [--dene]'); process.exit(1); }
let ham = readFileSync(dosya);
if (ham[0] === 0x1f && ham[1] === 0x8b) ham = gunzipSync(ham);
const yedek = JSON.parse(ham.toString('utf8'));

// Eski sistemin artık gerekmeyen kayıtları: e-postalı giriş kayıtları, eski isim listeleri, bildirim adresleri
const ATLA = [/^girisler\//, /^people\//, /^tokens\//, /^kodlar\/[^/]+\/kisiler\//];
const adSade = ad => String(ad || '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i')
  .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, ' ').trim();

let belgeler = Object.entries(yedek.belgeler).filter(([yol]) => !ATLA.some(r => r.test(yol)));
let hesaplar = yedek.hesaplar;
// Bölüm kodu kaydı olmayan eski bir yedekte kişiler yeni sistemde giriş yapamaz (ilk girişte kod sorulur).
// Bu durumda kişiler ve onlara bağlı kayıtlar aktarılmaz: ilk kaydolan kişi yönetici olur ve yeni bölüm kodunu belirler,
// diğerleri o kodla yeniden kaydolur. Takvim, seminerler, duyurular ve diğer her şey aktarılır.
const kodVar = belgeler.some(([y]) => /^kodlar\/[^/]+$/.test(y));
if (!hesaplar && !kodVar) {
  const KISISEL = [/^users\//, /^config\/(public|uye)$/, /^katilim\//];
  const atlanan = belgeler.filter(([y]) => KISISEL.some(r => r.test(y))).length;
  belgeler = belgeler.filter(([y]) => !KISISEL.some(r => r.test(y)));
  hesaplar = [];
  console.log(`Not: yedekte bölüm kodu kaydı yok. Kişi kayıtları (${atlanan} belge) aktarılmayacak; herkes yeni sistemde yeniden kaydolacak, ilk kaydolan yönetici olacak.`);
}
if (!hesaplar) {
  // Eski yedek: PIN'ler Firebase'de kaldı. Herkes ilk girişte bölüm koduyla PIN'ini yeniden belirleyecek.
  hesaplar = belgeler.filter(([y]) => /^users\/[^/]+$/.test(y)).map(([y, v]) => ({ uid: y.split('/')[1], ad_anahtar: adSade(v.ad), olusturma: Date.now() }));
}
const ayniAd = hesaplar.map(h => h.ad_anahtar).filter((a, i, d) => d.indexOf(a) !== i);

const say = {};
belgeler.forEach(([y]) => { const g = y.split('/').filter((_, i) => i % 2 === 0).join('/'); say[g] = (say[g] || 0) + 1; });
console.log(`Yedek zamanı: ${yedek.zaman}\nAktarılacak: ${belgeler.length} belge, ${hesaplar.length} kişi`);
console.table(say);
if (ayniAd.length) console.log('UYARI: aynı adla birden fazla kişi var, bunlardan sadece biri giriş yapabilir:', [...new Set(ayniAd)]);
if (dene) { console.log('Deneme modu: hiçbir şey yazılmadı.'); process.exit(0); }

async function gonder(govde) {
  const r = await fetch(SUNUCU.replace(/\/$/, '') + '/api/ice-aktar', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-HistoApp': '1', Authorization: 'Bearer ' + GOREV_ANAHTARI },
    body: JSON.stringify(govde)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j.hata || ''}`);
  return j;
}
// Parça parça gönder (her istek en fazla 400 belge ve ~2 MB)
let parca = {}, boyut = 0, n = 0;
const bosalt = async () => { if (!n) return; await gonder({ belgeler: parca }); process.stdout.write('.'); parca = {}; boyut = 0; n = 0; };
for (const [yol, veri] of belgeler) {
  const b = JSON.stringify(veri).length;
  if (n >= 400 || boyut + b > 2_000_000) await bosalt();
  parca[yol] = veri; boyut += b; n++;
}
await bosalt();
if (hesaplar.length) {
  const s = await gonder({ hesaplar });
  console.log(`\nTamam. ${s.hesap} kişinin giriş kaydı oluşturuldu.${s.cakisan.length ? ' Çakışan: ' + s.cakisan.join(', ') : ''}`);
} else console.log('\nTamam.');
