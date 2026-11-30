// Yayınlama sırasında çalışır: sunucunun gizli ayarlarını kimseye göstermeden oluşturur.
//  - PIN_BIBERI ve bildirim anahtarları (VAPID) yoksa üretilir; bir kez üretildikten sonra hiç değişmez.
//  - GOREV_ANAHTARI GitHub'daki gizli değerden her seferinde aktarılır.
import { execFileSync } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { randomBytes, webcrypto } from 'node:crypto';

const W = new URL('./node_modules/.bin/wrangler', import.meta.url).pathname;
const kok = new URL('../', import.meta.url).pathname;
const wr = (...a) => execFileSync(W, a, { cwd: kok, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const mevcut = new Set(JSON.parse(wr('secret', 'list', '--format', 'json')).map(s => s.name));
const yeni = {};
if (!mevcut.has('PIN_BIBERI')) yeni.PIN_BIBERI = randomBytes(32).toString('base64url');
if (!mevcut.has('VAPID_PRIVATE') || !mevcut.has('VAPID_PUBLIC')) {
  const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  yeni.VAPID_PUBLIC = Buffer.from(await webcrypto.subtle.exportKey('raw', k.publicKey)).toString('base64url');
  yeni.VAPID_PRIVATE = (await webcrypto.subtle.exportKey('jwk', k.privateKey)).d;
}
if (process.env.GOREV_ANAHTARI) yeni.GOREV_ANAHTARI = process.env.GOREV_ANAHTARI;
else console.log('::warning::GOREV_ANAHTARI GitHub gizli değeri tanımlı değil; yedek ve program kontrolü çalışmaz.');
if (!Object.keys(yeni).length) { console.log('Gizli ayarlar tamam.'); process.exit(0); }
const dosya = '/tmp/gizliler-' + randomBytes(6).toString('hex') + '.json';
try { writeFileSync(dosya, JSON.stringify(yeni), { mode: 0o600 }); wr('secret', 'bulk', dosya); }
finally { rmSync(dosya, { force: true }); }
console.log('Ayarlanan:', Object.keys(yeni).join(', '));
