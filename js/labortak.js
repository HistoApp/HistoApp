// Laboratuvar sorumlu listesi: uygulama ve sunucunun ortak kullandığı küçük yardımcılar.
// Kayıt: labSorumlu/<haftanın pazartesisi> = { kisiler: [{ ad, uid|null }], not? }

// Küçük harf, tek boşluk; Türkçe harfler sadeleşir ki "Fatos" ile "Fatoş" eşleşsin
const sade = t => String(t || '').toLocaleLowerCase('tr').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o')
  .replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const ilkAd = t => sade(t).split(' ')[0] || '';

export const isoGun = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const gunEkle = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return isoGun(d); };
// Verilen günün haftasının pazartesisi
export const pazartesi = iso => { const d = parse(iso); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoGun(d); };
export const pazartesiMi = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso) && parse(iso).getDay() === 1;

// Listedeki adı üyelerden biriyle eşleştir: tam ad aynıysa, ilk ad tek bir üyeyle eşleşiyorsa
// ya da ad, tek bir üyenin adlarından biriyse ("Özden" → "Ezgi Özden Çelikel", "Oktay" → "Celal Oktay Karataş")
export function eslestir(ad, uyeler) {
  const s = sade(ad); if (!s) return null;
  const tam = uyeler.filter(u => sade(u.ad) === s);
  if (tam.length === 1) return tam[0].id;
  if (s.includes(' ')) return null;
  const ilk = uyeler.filter(u => ilkAd(u.ad) === s);
  if (ilk.length === 1) return ilk[0].id;
  if (ilk.length > 1) return null;
  const herhangi = uyeler.filter(u => sade(u.ad).split(' ').includes(s));
  return herhangi.length === 1 ? herhangi[0].id : null;
}
// Kaydın kişisinin uid'i: kaydedilmişse o, yoksa ada göre
export const kisiUid = (k, uyeler) => k?.uid || eslestir(k?.ad, uyeler);

// Toplu ekleme: her satır bir hafta. Tarih (07.12.2026 ya da 2026-12-07) ve en az bir ad gerekir.
// Tablodan kopyalanan satırlar da olur: "1  07.12.2026  11.12.2026  Buket  Gülşah  not"
const TARIH = /(\d{1,2})[./](\d{1,2})[./](\d{4})|(\d{4})-(\d{1,2})-(\d{1,2})/g;
export function listeCoz(metin) {
  const haftalar = [], hatalar = [];
  for (const [i, ham] of String(metin || '').split(/\r?\n/).entries()) {
    const satir = ham.trim(); if (!satir) continue;
    const tarihler = [...satir.matchAll(TARIH)];
    if (!tarihler.length) { if (!/hafta|sorumlu/i.test(satir)) hatalar.push(`${i + 1}. satırda tarih yok`); continue; }
    const t = tarihler[0], iso = t[3] ? `${t[3]}-${t[2].padStart(2, '0')}-${t[1].padStart(2, '0')}` : `${t[4]}-${t[5].padStart(2, '0')}-${t[6].padStart(2, '0')}`;
    if (isNaN(parse(iso))) { hatalar.push(`${i + 1}. satırda tarih okunamadı`); continue; }
    const kalan = satir.replace(TARIH, '\t').split(/\t|[,;&]| ve | - | – /).map(x => x.trim()).filter(x => x && !/^\d+$/.test(x));
    if (!kalan.length) { hatalar.push(`${i + 1}. satırda ad yok`); continue; }
    haftalar.push({ hafta: pazartesi(iso), adlar: kalan.slice(0, 2), not: kalan.slice(2).join(', ').slice(0, 120) || null });
  }
  return { haftalar, hatalar };
}
