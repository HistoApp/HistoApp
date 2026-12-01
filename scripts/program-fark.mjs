// Fakülte sayfalarındaki ders programı PDF'lerinin değişip değişmediğini bulan yardımcılar.
// Ağ ve sunucu kullanmaz; böylece ayrı ayrı test edilebilir.

// HTML karakter kodlarını (&ouml; &#252; gibi) harfe çevirir
const VARLIK = { nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', ouml: 'ö', Ouml: 'Ö', uuml: 'ü', Uuml: 'Ü', ccedil: 'ç', Ccedil: 'Ç', iacute: 'í', ndash: '–', mdash: '—' };
export const varlik = t => t
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (x, n) => VARLIK[n] ?? x);

// Sayfadaki bütün PDF linklerini {url, etiket} olarak çıkarır
export function pdfLinkleri(html, taban) {
  const sonuc = [], gorulen = new Set();
  const re = /<a\b[^>]*href\s*=\s*["']([^"']+?\.pdf)(?:[?#][^"']*)?["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    let url;
    try { url = new URL(m[1].replace(/&amp;/g, '&'), taban).href; } catch { continue; }
    if (gorulen.has(url)) continue;
    gorulen.add(url);
    const etiket = varlik(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
      || decodeURIComponent(url.split('/').pop());
    sonuc.push({ url, etiket });
  }
  return sonuc;
}

// Satır çıkarma biçiminin sürümü: değişirse eski kayıtlar bir sonraki kontrolde yeniden çıkarılır
export const SATIR_SURUMU = 2;

const histolojiMi = s => /histoloji|embriyoloji/i.test(s.toLocaleLowerCase('tr'));
const TARIH_SAAT = /^(\d{1,2}\.\d{1,2}\.\d{4})\s+(\S+)\s+(\d{1,2}[:.]\d{2}\s*-\s*\d{1,2}[:.]\d{2})\s*(.*)$/;

// PDF metninden histoloji derslerini çıkarır. Her ders: "tarih gün saat içerik".
// Tablodaki bir hücre birkaç satıra bölünebilir; fakülte PDF'i yeniden kaydettiğinde tarih/saat ile ders adı
// ayrı satırlara düşebiliyor. Bu yüzden tarihsiz histoloji satırı, en yakın (±2 satır) tarih-saat satırına bağlanır;
// aynı uzaklıkta birden çok varsa kendi içeriği en az olan (yani hücresi bölünmüş olan) seçilir.
export function histolojiSatirlari(metin) {
  const sat = metin.split(/\r?\n/).map(s => s.replace(/\s+/g, ' ').trim());
  const dt = sat.map(s => s.match(TARIH_SAAT));
  const dersler = new Map(); // "tarih saat" → { bas, parcalar: [] }
  const ekle = (j, metin) => {
    const m = dt[j], anahtar = m[1] + ' ' + m[3].replace(/\s+/g, '');
    if (!dersler.has(anahtar)) dersler.set(anahtar, { bas: `${m[1]} ${m[2]} ${m[3]}`, parcalar: m[4] ? [m[4]] : [] });
    const d = dersler.get(anahtar); if (metin && !d.parcalar.includes(metin)) d.parcalar.push(metin);
  };
  const tarihsiz = [];
  sat.forEach((s, i) => {
    if (!histolojiMi(s) || s.length <= 12) return;
    if (dt[i]) { ekle(i, ''); return; }
    let sec = -1;
    for (const u of [1, 2]) {
      const aday = [i - u, i + u].filter(j => dt[j]);
      if (aday.length) { sec = aday.sort((a, b) => dt[a][4].length - dt[b][4].length || a - b)[0]; break; }
    }
    if (sec >= 0) ekle(sec, s); else tarihsiz.push(s);
  });
  // Okunurluk için histoloji geçen parçalar önce (hoca adı gibi kalanlar sonra)
  const sirala = l => [...l.filter(histolojiMi), ...l.filter(x => !histolojiMi(x))];
  return [...[...dersler.values()].map(d => `${d.bas} ${sirala(d.parcalar).join(' ')}`.trim()), ...new Set(tarihsiz)];
}

// Karşılaştırma anahtarı: satırın kelimeleri sıralanmış hâli. Aynı dersin metni PDF'te farklı sırayla
// bölünse de anahtar aynı kalır.
export const satirAnahtari = s => String(s).toLocaleLowerCase('tr').replace(/\s*-\s*/g, '-').split(/\s+/).filter(Boolean).sort().join(' ');

// Önceki ve şimdiki durumu karşılaştırır.
// once/simdi: { [url]: { etiket, sayfa, hash, satirlar } }
export function farklar(once, simdi) {
  const out = [];
  const eskiEtiket = {};
  for (const [url, d] of Object.entries(once)) eskiEtiket[d.sayfa + '|' + d.etiket] = url;
  for (const [url, d] of Object.entries(simdi)) {
    const eski = once[url];
    if (eski) {
      if (eski.hash && d.hash && eski.hash !== d.hash) out.push(fark('icerik', url, d, eski));
      continue;
    }
    // Aynı etiketle daha önce başka bir dosya varsa "güncellenmiş", yoksa "yeni"
    const oncekiUrl = eskiEtiket[d.sayfa + '|' + d.etiket];
    out.push(fark(oncekiUrl ? 'guncel' : 'yeni', url, d, oncekiUrl ? once[oncekiUrl] : null));
  }
  for (const [url, d] of Object.entries(once))
    if (!simdi[url] && !Object.values(simdi).some(x => x.sayfa === d.sayfa && x.etiket === d.etiket))
      out.push({ tur: 'kaldirildi', url, sayfa: d.sayfa, etiket: d.etiket, eklenen: [], cikan: [] });
  return out;
}

function fark(tur, url, d, eski) {
  // Eski kayıt önceki çıkarma biçimindeyse satırları karşılaştırılamaz (yalancı fark üretir)
  const karsilastir = eski && (eski.surum || 1) === (d.surum || 1);
  const a = new Set((eski?.satirlar || []).map(satirAnahtari)), b = new Set((d.satirlar || []).map(satirAnahtari));
  return {
    tur, url, sayfa: d.sayfa, etiket: d.etiket,
    eklenen: karsilastir ? (d.satirlar || []).filter(x => !a.has(satirAnahtari(x))) : [],
    cikan: karsilastir ? (eski.satirlar || []).filter(x => !b.has(satirAnahtari(x))) : []
  };
}

export const TUR = { yeni: 'yeni program eklendi', guncel: 'güncellenmiş program yüklendi', icerik: 'dosyanın içeriği değişti', kaldirildi: 'program sayfadan kaldırıldı' };

// PDF metninden ders kurulunun adını bulmaya çalışır ("Dolaşım ve Solunum Sistemleri Ders Kurulu" gibi)
export function kurulAdi(metin) {
  const satirlar = metin.split(/\r?\n/).slice(0, 60).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const s = satirlar.find(x => /kurul/i.test(x.toLocaleLowerCase('tr')) && x.length < 120);
  return s ? s.replace(/^\d+\.\s*/, '') : '';
}

// Sınav satırlarını ve yakınlarındaki tarihleri bulur: [{metin, once, sonra}]
// once: sınav satırından geriye doğru en yakın tarih, sonra: ileriye doğru en yakın tarih
export function sinavlar(metin) {
  const satir = metin.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim());
  const tarihRe = /(\d{1,2})[./](\d{1,2})[./](20\d{2})/;
  const iso = m => `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const out = [];
  satir.forEach((x, i) => {
    if (!/s[ıi]nav/i.test(x.toLocaleLowerCase('tr')) || x.length > 160) return;
    const ayni = x.match(tarihRe);
    let once = ayni ? iso(ayni) : '', sonra = '';
    for (let j = i - 1; !once && j >= Math.max(0, i - 40); j--) { const m = satir[j].match(tarihRe); if (m) once = iso(m); }
    for (let j = i + 1; !sonra && j <= Math.min(satir.length - 1, i + 40); j++) { const m = satir[j].match(tarihRe); if (m) sonra = iso(m); }
    out.push({ metin: x, once, sonra });
  });
  return out;
}
