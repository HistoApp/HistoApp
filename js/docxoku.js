// Word (.docx) dosyasından düz metin: dosyayı tarayıcıda açar, word/document.xml'i çıkarır, paragrafları satır satır döndürür.
// Hiçbir yere yüklenmez; dış kütüphane gerekmez (zip'i kendimiz okuyoruz, açma için tarayıcının DecompressionStream'i).

async function inflateRaw(veri) {
  const ds = new DecompressionStream('deflate-raw');
  const akis = new Blob([veri]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(akis).arrayBuffer());
}

async function zipDosyasi(buf, ad) {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  // Merkezi dizinin sonu (EOCD) imzası 0x06054b50, dosyanın sonundan geriye aranır
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Bu bir Word (.docx) dosyası değil.');
  const adet = v.getUint16(e + 10, true); let p = v.getUint32(e + 16, true);
  const dec = new TextDecoder();
  for (let k = 0; k < adet; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const yontem = v.getUint16(p + 10, true), boy = v.getUint32(p + 20, true);
    const adBoy = v.getUint16(p + 28, true), ekBoy = v.getUint16(p + 30, true), yorumBoy = v.getUint16(p + 32, true);
    const yerel = v.getUint32(p + 42, true), isim = dec.decode(u8.subarray(p + 46, p + 46 + adBoy));
    if (isim === ad) {
      const veriBas = yerel + 30 + v.getUint16(yerel + 26, true) + v.getUint16(yerel + 28, true);
      const ham = u8.subarray(veriBas, veriBas + boy);
      return dec.decode(yontem === 0 ? ham : await inflateRaw(ham));
    }
    p += 46 + adBoy + ekBoy + yorumBoy;
  }
  throw new Error('Word dosyasının içeriği bulunamadı.');
}

const XML = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&apos;': "'" };
export async function docxMetni(dosya) {
  const xml = await zipDosyasi(await dosya.arrayBuffer(), 'word/document.xml');
  return xml.split(/<\/w:p>/).map(p => [...p.matchAll(/<w:(t|tab)\b[^>]*?(?:\/>|>([^<]*)<\/w:t>)/g)].map(m => m[1] === 'tab' ? '\t' : (m[2] || '')).join('')
    .replace(/&(lt|gt|amp|quot|apos);/g, x => XML[x])).join('\n');
}
