// Preparat listesini (data/preparatlar.json) arşive yükler ve data/preparat-ders.json'a göre uygulama konularına bağlar.
// Her satırın sabit bir kimliği var (liste-001…); arşivde zaten olan satırlara dokunulmaz,
// böylece uygulamada yapılan düzeltmeler ve fotoğraflar korunur.
import { readFileSync, appendFileSync } from 'node:fs';
import { konuId } from '../sunucu/src/mesaj/gunluk.js';

const { SUNUCU, GOREV_ANAHTARI } = process.env;
const kuru = process.env.KURU === 'true';
if (!SUNUCU || !GOREV_ANAHTARI) { console.error('SUNUCU ve GOREV_ANAHTARI tanımlı olmalı.'); process.exit(1); }
const adres = SUNUCU.replace(/\/$/, '');
const oku = f => JSON.parse(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
const { kaynak, preparatlar } = oku('preparatlar.json');
const eslesme = oku('preparat-ders.json');

// Arşivde zaten olanlar
const mevcut = new Set();
let sonra = '';
do {
  const r = await fetch(`${adres}/api/yedek?sonra=${encodeURIComponent(sonra)}`, { headers: { Authorization: 'Bearer ' + GOREV_ANAHTARI } });
  if (!r.ok) { console.error('Sunucu:', r.status, await r.text()); process.exit(1); }
  const j = await r.json();
  Object.keys(j.belgeler).filter(y => /^preps\/[^/]+$/.test(y)).forEach(y => mevcut.add(y.slice(6)));
  sonra = j.sonraki;
} while (sonra);

// Her preparatın bağlı olduğu uygulama konuları
const dersler = new Map();
for (const o of eslesme) for (const p of preparatlar)
  if (o.kodlar.includes(p.kutu) || (p.kutu === '?' && o.kodlar.includes(p.organ))) {
    if (!dersler.has(p.id)) dersler.set(p.id, []);
    const k = konuId(o.s, o.topic);
    if (!dersler.get(p.id).includes(k)) dersler.get(p.id).push(k);
  }

const yeni = preparatlar.filter(p => !mevcut.has(p.id));
const islemler = yeni.map(({ id, ...p }) => ({ t: 'set', yol: 'preps/' + id, veri: { ...p, yapilar: '', dersler: dersler.get(id) || [], kapak: '', zaman: { __s: 'zaman' } } }));
if (!kuru) for (let i = 0; i < islemler.length; i += 400) {
  const r = await fetch(`${adres}/api/gorev`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-HistoApp': '1', Authorization: 'Bearer ' + GOREV_ANAHTARI },
    body: JSON.stringify({ islemler: islemler.slice(i, i + 400) })
  });
  if (!r.ok) { console.error('Sunucu:', r.status, await r.text()); process.exit(1); }
}
const bagli = yeni.filter(p => dersler.has(p.id)).length;
const rapor = `${kaynak}: ${preparatlar.length} satır · arşivde zaten olan ${preparatlar.length - yeni.length} · ${kuru ? 'eklenecek' : 'eklenen'} ${yeni.length} (${bagli} tanesi uygulama konularına bağlı)${kuru ? ' · kuru deneme, hiçbir şey yazılmadı' : ''}`;
console.log(rapor);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## Preparat listesi\n\n' + rapor + '\n');
