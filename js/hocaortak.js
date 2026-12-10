// Öğretim üyesi (hoca) modülünün uygulama ve sunucuda ortak kısmı: programdaki "who" alanından hoca adlarını
// çıkarır, bir dersin hocaya ait olup olmadığına bakar, aynı konunun gruplarını tek satırda birleştirir.
const sade = s => String(s || '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/i̇/g, 'i')
  .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, ' ').trim();

// "13:30 Gökçen Gökçe Tepeli · 14:30 Erkan Gümüş" ya da "A, B" → ['Gökçen Gökçe Tepeli', 'Erkan Gümüş']
export const adlariAyir = who => String(who || '').split(/[,·;/]| ve /).map(x => x.replace(/^\s*\d{1,2}[:.]\d{2}\s*/, '').trim()).filter(x => x.length > 3);

// Programdaki ders ve uygulamalarda geçen bütün hoca adları (en çok geçen önce)
export function hocaAdlari(events) {
  const say = new Map();
  for (const e of events || []) if (e.k === 'T' || e.k === 'U') for (const a of adlariAyir(e.who)) say.set(a, (say.get(a) || 0) + 1);
  return [...say].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')).map(x => x[0]);
}

export const hocaninMi = (e, hocaAdi) => !!hocaAdi && (e.k === 'T' || e.k === 'U') && adlariAyir(e.who).some(a => sade(a) === sade(hocaAdi));

// Hesap adı programdaki bir adla eşleşiyor mu? (unvan ve büyük/küçük harf farkı önemsiz)
export function adiEslestir(ad, adlar) {
  const s = sade(String(ad || '').replace(/^(prof|doç|doc|dr|öğr|ogr|üyesi|uyesi|arş|ars|gör|gor)\.?\s+/gi, ''));
  if (!s) return '';
  const tam = adlar.find(a => sade(a) === s) || adlar.find(a => sade(a).includes(s) || s.includes(sade(a)));
  if (tam) return tam;
  // "Gökçen Tepeli" → "Gökçen Gökçe Tepeli": adın ve soyadın ikisi de geçiyorsa ve tek bir hoca uyuyorsa
  const p = s.split(' '), uyan = adlar.filter(a => { const q = sade(a).split(' '); return p.length > 1 && p.every(x => q.includes(x)); });
  return uyan.length === 1 ? uyan[0] : '';
}

// Aynı gün, aynı sınıf, aynı tür ve konudaki dersleri (gruplar) birleştirir
export function dersleriBirlestir(events) {
  const m = new Map();
  for (const e of [...events].sort((a, b) => (a.date + (a.t || '')).localeCompare(b.date + (b.t || '')))) {
    const k = `${e.date}|${e.s}|${e.k}|${e.topic}`;
    const v = m.get(k);
    if (!v) m.set(k, { date: e.date, s: e.s, c: e.c, k: e.k, topic: e.topic, t: e.t, e: e.e, yer: e.yer || '', gruplar: e.g ? [e.g] : [], who: e.who });
    else { if (e.g && !v.gruplar.includes(e.g)) v.gruplar.push(e.g); if ((e.e || '') > (v.e || '')) v.e = e.e; }
  }
  return [...m.values()];
}
