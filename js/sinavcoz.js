// Sınav kağıdının metninden (Word'den ya da yapıştırılan) sınıf, kurul, tür, saat ve soru–cevapları çıkarır.
// Beklenen biçim (bölümün kağıtları): "… DÖNEM 2 … 2. KURUL (DOLAŞIM ve SOLUNUM …) … UYGULAMA SINAVI … BAŞLANGIÇ SAATİ: 09.30 …
//   1. ORGANIN TAM ADINI YAZINIZ. (1 PUAN)
//   ………TONSİLLA PALATİNA………"
const kucuk = t => t.toLocaleLowerCase('tr');
const buyukBas = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
// Cümle düzeni; nokta sonrası yeni cümle büyük harfle. Kağıttaki bitişik yazımlar ("gösterilenyapının") ayrılır.
export const cumle = t => kucuk(t).replace(/gösterilen(?=\p{L})/gu, 'gösterilen ').trim().split(/(?<=[.!?])\s+/).map(buyukBas).join(' ');
// "AORT (ELASTİK ARTER)" → "Aort (Elastik Arter)"; bağlaçlar küçük kalır
const BAGLAC = new Set(['ve', 'ile', 'veya', 'ya', 'da', 'de']);
export const baslikHarf = t => kucuk(t).replace(/[\p{L}]+/gu, (w, i) => (i > 0 && BAGLAC.has(w)) ? w : w.charAt(0).toLocaleUpperCase('tr') + w.slice(1)).trim();
const noktasiz = t => t.replace(/[.…_]{2,}|…/g, ' ').replace(/\s+/g, ' ').trim();

export function sinavCoz(metin) {
  const satirlar = String(metin || '').split(/\r?\n/).map(s => s.replace(/\t/g, ' ').trim());
  const tum = satirlar.join(' ').replace(/\s+/g, ' ');
  const U = tum.toLocaleUpperCase('tr');
  const sonuc = { sinif: '', kurul: '', tur: '', saat: '', yil: '', notlar: [], sorular: [] };
  const fak = /D[İI]Ş HEK[İI]ML[İI][ĞG][İI]/.test(U) ? 'Diş' : /TIP FAK/.test(U) ? 'Tıp' : '';
  const don = U.match(/D[ÖO]NEM\s*(\d)/);
  if (fak && don) sonuc.sinif = `${fak} D${don[1]}`;
  const kr = tum.match(/(\d+)\s*\.\s*KURUL\s*\(([^)]+)\)/i);
  if (kr) sonuc.kurul = `${kr[1]}. Kurul · ${baslikHarf(kr[2]).replace(/\s*Ders Kurulu$/i, '')}`;
  sonuc.tur = /UYGULAMA SINAV/.test(U) ? 'uygulama' : /TEOR[İI]K|YAZILI/.test(U) ? 'teorik' : '';
  const st = U.match(/BA[ŞS]LANGI[ÇC] SAAT[İI]\s*:?\s*(\d{1,2})[.:](\d{2})/);
  if (st) sonuc.saat = `${st[1].padStart(2, '0')}:${st[2]}`;
  const yl = U.match(/(20\d\d)\s*\/\s*(20\d\d)/); if (yl) sonuc.yil = `${yl[1]}–${yl[2]}`;
  for (const s of satirlar) { const n = s.match(/^NOT\s*\d*\s*:\s*(.+)$/i); if (n) sonuc.notlar.push(cumle(n[1])); }
  // Sorular: "1. … (1 PUAN)" satırı; cevap, bir sonraki soruya kadar olan noktalı satır(lar)
  let cur = null;
  for (const s of satirlar) {
    if (!s) continue;
    const q = s.match(/^(\d{1,3})\s*[.)-]\s*(.+?)\s*(?:\(\s*(\d+(?:[.,]\d+)?)\s*PUAN\s*\))?\s*$/i);
    if (q && !/^[.…]/.test(s)) {
      cur = { soru: cumle(q[2]), cevap: '', puan: q[3] ? Number(q[3].replace(',', '.')) : null };
      sonuc.sorular.push(cur); continue;
    }
    if (cur && /[.…]{2,}|…/.test(s)) { const c = noktasiz(s); if (c) cur.cevap = cur.cevap ? cur.cevap + ' / ' + cumle(c) : cumle(c); }
  }
  return sonuc;
}
