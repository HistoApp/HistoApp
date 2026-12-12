// Ders dağılımı listesinden anlatıcıları toplu eşleştirme (Word tablosu ya da yapıştırılan metin).
// Biçim: "Dönem 2" gibi başlıklar, sonra her satırda: Dersin adı | 29.09.2026-30.09.2026 | Sorumlu asistan
// Ders, programdaki uygulamaya önce tarih aralığına (aynı dönem), bulunamazsa ad benzerliğine göre bağlanır.
import { eslestir } from './labortak.js';

const sade = s => String(s || '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i')
  .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, ' ').trim();
const BOS = new Set(['ve', 'ile', 'histolojisi', 'histolojik', 'yapisi', 'dokusu', 'doku', 'sistemi', 'sistem']);
const kokler = s => sade(s).split(' ').filter(w => w.length > 2 && !BOS.has(w)).map(w => w.slice(0, 5));
export function benzerlik(a, b) {
  const x = kokler(a), y = new Set(kokler(b));
  return x.length ? x.filter(w => y.has(w)).length / x.length : 0;
}

const TARIH = /(\d{1,2})[./](\d{1,2})[./](\d{4})/g;
const tarihVar = s => /\d{1,2}[./]\d{1,2}[./]\d{4}/.test(s);
const iso = (g, a, y) => `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}`;
const BASLIK = /^(dersin ad[ıi]|tarih|sorumlu asistan|anlat[ıi]c[ıi]|ders)$/i;

export function listeyiCoz(metin) {
  const parcalar = [];
  let sinif = '';
  for (const satir of String(metin || '').split(/\r?\n/)) for (const h of satir.split('\t')) {
    const t = h.trim(); if (!t) continue;
    const d = t.match(/(t[ıi]p|di[şs])?\s*d[öo]nem\s*(\d)/i) || t.match(/^(t[ıi]p|di[şs])\s*d\s*(\d)$/i);
    if (d && t.length < 30) { sinif = `${/di[şs]/i.test(d[1] || '') ? 'Diş' : 'Tıp'} D${d[2]}`; continue; }
    if (BASLIK.test(t)) continue;
    parcalar.push({ t, sinif });
  }
  const sonuc = [];
  parcalar.forEach((p, i) => {
    const tar = [...p.t.matchAll(TARIH)]; if (!tar.length) return;
    const ders = parcalar[i - 1], kisi = parcalar[i + 1];
    if (!ders || tarihVar(ders.t)) return;
    sonuc.push({ ders: ders.t, sinif: p.sinif, bas: iso(...tar[0].slice(1)), bit: iso(...tar[tar.length - 1].slice(1)), ad: kisi && !tarihVar(kisi.t) ? kisi.t : '' });
  });
  return sonuc;
}

// Ad → hesap: tam ad ya da tek eşleşen ilk ad; "Coşkun" → "Coşkuncan" gibi ilk adı bununla başlayan tek kişi
export function kisiBul(ad, uyeler) {
  const uid = eslestir(ad, uyeler); if (uid || !ad || ad.includes(' ')) return uid || '';
  const s = sade(ad), b = uyeler.filter(u => sade(u.ad).split(' ')[0].startsWith(s));
  return b.length === 1 ? b[0].id : '';
}

// Yıl yazım hatasına dayanıklı tarih kontrolü (07.01.2026 yazılıp 2027 kastedilmiş olabilir)
const aralikta = (g, bas, bit) => g >= bas && g <= bit;
const yilKaydir = (g, n) => (Number(g.slice(0, 4)) + n) + g.slice(4);

// konular: [{ id, s, topic, son, ... }] (uygulama konuları), olaylar: U etkinlikleri
export function eslestirListe(liste, olaylar, uyeler) {
  return liste.map(x => {
    const aday = olaylar.filter(e => e.k === 'U' && (!x.sinif || e.s === x.sinif));
    let tarihli = aday.filter(e => aralikta(e.date, x.bas, x.bit));
    if (!tarihli.length) tarihli = aday.filter(e => [-1, 1].some(n => aralikta(e.date, yilKaydir(x.bas, n), yilKaydir(x.bit, n))));
    const puanla = l => [...new Map(l.map(e => [e.s + '|' + e.topic, e])).values()].map(e => ({ e, p: benzerlik(x.ders, e.topic) })).sort((a, b) => b.p - a.p);
    let secim = puanla(tarihli)[0];
    if (!secim) { const b = puanla(aday)[0]; if (b && b.p >= 0.5) secim = b; }
    const uid = kisiBul(x.ad, uyeler);
    return { ...x, s: secim?.e.s || '', topic: secim?.e.topic || '', uid: uid || '', kisi: uyeler.find(u => u.id === uid)?.ad || '' };
  });
}
