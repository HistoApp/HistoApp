// Quiz görüntüsü hazırlar: büyük bir mikroskop görüntüsünden "yakından uzağa" kademeli kesitler üretir.
// Kullanım: node scripts/quiz-kirp.mjs <görüntü dosyası> <çıktı klasörü> [x y]
//   x, y: odak noktası (0–1 arası, görüntü genişliği/yüksekliğine göre). Verilmezse en "dolu" bölge otomatik seçilir.
// Çıktı: 1.jpg (en yakın) … 4.jpg (tüm görüntü) ve odak.json
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const [, , girdi, cikti, xA, yA] = process.argv;
mkdirSync(cikti, { recursive: true });
const img = sharp(girdi, { limitInputPixels: false });
const { width: W, height: H } = await img.metadata();

// Otomatik odak: görüntüyü küçültüp ızgara hücrelerinde doku "doluluğunu" ölçer (boş cam beyazdır, doku renkli ve
// ayrıntılıdır). Puan = ortalama koyuluk + ayrıntı (yerel değişkenlik). Kenarlardan uzak en yüksek puanlı hücre seçilir.
async function otomatikOdak() {
  const K = 400, kucuk = await sharp(girdi).resize(K).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = kucuk, w = info.width, h = info.height, hucre = 20;
  let en = null;
  for (let cy = hucre; cy + hucre * 2 <= h - hucre; cy += hucre / 2) for (let cx = hucre; cx + hucre * 2 <= w - hucre; cx += hucre / 2) {
    let top = 0, kare = 0, n = 0;
    for (let y = cy; y < cy + hucre * 2; y++) for (let x = cx; x < cx + hucre * 2; x++) { const v = data[y * w + x]; top += v; kare += v * v; n++; }
    const ort = top / n, sapma = Math.sqrt(kare / n - ort * ort), koyu = 255 - ort;
    const puan = (ort > 235 ? -1e9 : 0) + koyu * 0.6 + sapma;
    if (!en || puan > en.puan) en = { puan, x: (cx + hucre) / w, y: (cy + hucre) / h };
  }
  return en;
}

const odak = xA ? { x: Number(xA), y: Number(yA), elle: true } : await otomatikOdak();
// Kademeler: görüntü genişliğinin şu kesri gösterilir (1 = tamamı). Son kademe en yakın.
const KESIR = [1 / 10, 1 / 5, 1 / 2.5, 1];
const OUT_W = 900, OUT_H = Math.round(OUT_W * H / W);
for (let i = 0; i < KESIR.length; i++) {
  const cw = Math.round(W * KESIR[i]), ch = Math.round(H * KESIR[i]);
  const left = Math.min(W - cw, Math.max(0, Math.round(odak.x * W - cw / 2)));
  const top = Math.min(H - ch, Math.max(0, Math.round(odak.y * H - ch / 2)));
  await sharp(girdi, { limitInputPixels: false }).extract({ left, top, width: cw, height: ch })
    .resize(OUT_W, OUT_H, { kernel: 'lanczos3' }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${cikti}/${i + 1}.jpg`);
}
writeFileSync(`${cikti}/odak.json`, JSON.stringify({ W, H, odak, kesir: KESIR }, null, 2));
console.log('Odak:', odak, 'Boyut:', W, 'x', H);
