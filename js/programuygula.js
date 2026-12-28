// Program değişikliğini takvime uygulama: fakülte PDF'inden çıkan (−) ve eklenen (+) satırları derse çevirir,
// eşleştirir (taşınan / saati değişen / yeni / kaldırılan) ve takvimdeki dersi bulur. Yönetici onaylayınca uygulanır.
import { benzerlik } from './anlaticiliste.js';

const SINIF = { 'Tıp Dönem I': 'Tıp D1', 'Tıp Dönem II': 'Tıp D2' };
export const sinifAdi = sayfa => SINIF[sayfa] || sayfa;
const dk = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
const saat = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

// "25.12.2026 Cuma 09:30 - 10:15 Teorik Histoloji ve Embriyoloji Sindirim … Esra GÖKMEN YILMAZ"
export function satirCoz(ham) {
  const s = String(ham || '').replace(/\s+/g, ' ');
  const m = s.match(/(\d{2})\.(\d{2})\.(\d{4})\s+\S+\s+(\d{1,2}[:.]\d{2})\s*-\s*(\d{1,2}[:.]\d{2})\s*(.*)/);
  if (!m) return null;
  let t = m[4].replace('.', ':').padStart(5, '0'), e = m[5].replace('.', ':').padStart(5, '0');
  const metin = m[6];
  const k = /sınav/i.test(metin) ? 'S' : /teorik/i.test(metin) ? 'T' : /uygulama/i.test(metin) ? 'U' : null;
  if (!k) return null;
  // Sınavda gerçek saat metinde yazar: "Saat: 14:30 (C ve D Grubu)"
  const ss = k === 'S' && metin.match(/saat\s*:?\s*(\d{1,2})[:.](\d{2})/i);
  if (ss) { const fark = dk(e) - dk(t); t = `${ss[1].padStart(2, '0')}:${ss[2]}`; e = saat(dk(t) + fark); }
  const grup = (metin.match(/\(([A-D](?:\s*(?:ve|,)\s*[A-D])*)\s*grubu?\)/i) || [])[1] || '';
  const konu = metin.replace(/saat\s*:?\s*\d{1,2}[:.]\d{2}/gi, '').replace(/\([^)]*grubu?\)/gi, '')
    .replace(/teorik|uygulama|histoloji\s+ve\s+embriyoloji/gi, '').replace(/(\s+[A-ZÇĞİÖŞÜ]{2,})+\s*$/u, '')
    .replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return { date: `${m[3]}-${m[2]}-${m[1]}`, t, e, k, grup, konu, ham: s };
}

// Ardışık saatleri (aynı gün, tür, konu) tek derste birleştirir
function bloklar(satirlar) {
  const l = satirlar.map(satirCoz).filter(Boolean).sort((a, b) => (a.date + a.t).localeCompare(b.date + b.t));
  const out = [];
  for (const x of l) {
    const s = out[out.length - 1];
    if (s && s.date === x.date && s.k === x.k && s.grup === x.grup && (s.konu === x.konu || !x.konu || !s.konu) && dk(x.t) - dk(s.e) <= 20) { s.e = x.e; s.konu ||= x.konu; s.satir++; }
    else out.push({ ...x, satir: 1 });
  }
  return out;
}

const benzer = (a, b) => a.k === b.k && (a.k === 'S' ? (a.grup === b.grup || !a.grup || !b.grup) && (a.date === b.date || benzerlik(a.konu, b.konu) >= 0.5)
  : Math.max(benzerlik(a.konu, b.konu), benzerlik(b.konu, a.konu)) >= 0.6 || (!a.konu && !b.konu && a.date === b.date));

// Takvimdeki karşılığı: aynı sınıf, tür ve gün; saat dersin içinde; konu en benzeri
function takvimde(b, s, olaylar) {
  const aday = olaylar.filter(e => e.id && e.s === s && e.k === b.k && e.date === b.date && (e.t === b.t || (dk(e.t) <= dk(b.t) && dk(b.t) < dk(e.e || e.t) + 1) || (dk(b.t) <= dk(e.t) && dk(e.t) < dk(b.e))));
  return aday.map(e => ({ e, p: benzerlik(b.konu, e.topic) + (b.grup && String(e.topic + ' ' + (e.g || '')).includes(b.grup.replace(/\s+/g, ' ')) ? 1 : 0) + (e.t === b.t ? 0.5 : 0) }))
    .sort((x, y) => y.p - x.p)[0]?.e || null;
}

// Değişiklik kaydı → öneriler: [{ tur: 'tasi'|'yeni'|'kaldir', eski?, yeni?, olay? }]
export function oneriler(d, olaylar) {
  const s = sinifAdi(d.sayfa), cik = bloklar(d.cikan || []), ekl = bloklar(d.eklenen || []);
  const kullanildi = new Set(), sonuc = [];
  for (const a of cik) {
    const i = ekl.findIndex((b, j) => !kullanildi.has(j) && benzer(a, b));
    if (i >= 0) { kullanildi.add(i); const b = ekl[i]; if (a.date !== b.date || a.t !== b.t || a.e !== b.e) sonuc.push({ tur: 'tasi', eski: a, yeni: b, olay: takvimde(a, s, olaylar) || takvimde(b, s, olaylar) }); }
    else sonuc.push({ tur: 'kaldir', eski: a, olay: takvimde(a, s, olaylar) });
  }
  ekl.forEach((b, j) => { if (!kullanildi.has(j)) sonuc.push({ tur: 'yeni', yeni: b, olay: takvimde(b, s, olaylar) }); });
  // Takvimde zaten yeni hâliyle duranlar uygulanmış sayılır
  return sonuc.map(o => ({ ...o, s, uygulandi: o.tur === 'tasi' ? !!o.olay && o.olay.date === o.yeni.date && o.olay.t === o.yeni.t
    : o.tur === 'yeni' ? !!o.olay : !o.olay }));
}

// Öneriyi takvim işlemine çevirir (veri katmanının yazma biçiminde)
export function islem(o) {
  if (o.tur === 'tasi' && o.olay) {
    const sure = dk(o.olay.e || o.olay.t) - dk(o.olay.t);
    return { t: 'update', id: o.olay.id, veri: { date: o.yeni.date, t: o.yeni.t, ...(o.olay.e ? { e: saat(dk(o.yeni.t) + Math.max(sure, dk(o.yeni.e) - dk(o.yeni.t))) } : {}) } };
  }
  if (o.tur === 'yeni' && !o.olay) return { t: 'add', veri: { date: o.yeni.date, t: o.yeni.t, e: o.yeni.e, k: o.yeni.k, s: o.s, c: o.s.startsWith('Diş') ? 'dis' : 'tip', topic: o.yeni.konu || (o.yeni.k === 'S' ? 'Uygulama sınavı' : 'Ders'), ...(o.yeni.grup ? { g: o.yeni.grup } : {}) } };
  if (o.tur === 'kaldir' && o.olay) return { t: 'delete', id: o.olay.id };
  return null;
}
