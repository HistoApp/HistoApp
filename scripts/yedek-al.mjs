// Sunucudaki bütün veriyi sayfa sayfa indirir ve yedek.json.gz dosyasına yazar.
import { writeFileSync, appendFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const { SUNUCU, GOREV_ANAHTARI } = process.env;
if (!SUNUCU || !GOREV_ANAHTARI) { console.error('SUNUCU ve GOREV_ANAHTARI tanımlı olmalı.'); process.exit(1); }
const yedek = { surum: 2, zaman: null, hesaplar: [], belgeler: {} };
let sonra = '';
do {
  const r = await fetch(`${SUNUCU.replace(/\/$/, '')}/api/yedek?sonra=${encodeURIComponent(sonra)}`, { headers: { Authorization: 'Bearer ' + GOREV_ANAHTARI } });
  if (!r.ok) { console.error('Sunucu:', r.status, await r.text()); process.exit(1); }
  const j = await r.json();
  if (!sonra) { yedek.zaman = j.zaman; yedek.hesaplar = j.hesaplar; }
  Object.assign(yedek.belgeler, j.belgeler);
  sonra = j.sonraki;
} while (sonra);
const json = JSON.stringify(yedek);
writeFileSync('yedek.json.gz', gzipSync(json));
const say = {};
Object.keys(yedek.belgeler).forEach(p => { const k = p.split('/').filter((_, i) => i % 2 === 0).join('/'); say[k] = (say[k] || 0) + 1; });
const ozet = `Toplam ${Object.keys(yedek.belgeler).length} kayıt, ${yedek.hesaplar.length} kişi · ${Math.ceil(json.length / 1024)} KB\n\n| Koleksiyon | Kayıt |\n|---|---|\n` +
  Object.entries(say).sort().map(([k, n]) => `| ${k} | ${n} |`).join('\n') + '\n';
console.log(ozet);
// Son duyuruların türü ve zamanı (içerik yazılmaz): bir gönderimin tamamlanıp tamamlanmadığını görmek için
const dz = t => { const n = typeof t === 'number' ? t : Number(t?.t ?? t?.v ?? t?.ms ?? (t?.seconds ? t.seconds * 1000 : NaN)); return Number.isFinite(n) ? new Date(n).toISOString() : JSON.stringify(t); };
console.log('Son duyurular:\n' + Object.entries(yedek.belgeler).filter(([p]) => p.startsWith('duyurular/')).map(([, d]) => `${dz(d.t)} ${d.tur}${/Yılbaşı teması/.test(d.title || '') ? ' (yılbaşı)' : ''}`).sort().slice(-9).join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## Veritabanı yedeği\n\n' + ozet);
