// Günün preparatı: büyük bir mikroskop görüntüsünden "yakından uzağa" 4 kademe üretir ve soru havuzuna ekler.
// Kullanım: node scripts/quiz-kirp.mjs <görüntü> <soru-bilgisi.json>
//   soru-bilgisi.json: { cevap, esanlam?: [], boya?, aciklama?, odak?: "x,y" (0–1), kaynak: { ad, yazar, lisans, lisansUrl, url } }
// Odak verilmezse doku olan rastgele bir bölge seçilir (boş cam ve kenarlar hariç).
// Çıktı: data/quiz/<id>/<rastgele>.jpg (en yakından tüm görüntüye) ve data/quiz/havuz.json'a yeni kayıt.
// Dosya adları rastgeledir; havuz.json sadece sunucuda kullanılır, cevaplar telefona gitmez.
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const [, , girdi, bilgiDosyasi] = process.argv;
const bilgi = JSON.parse(readFileSync(bilgiDosyasi, 'utf8'));
const { width: W, height: H } = await sharp(girdi, { limitInputPixels: false }).metadata();

// Doku olan hücreler: görüntü küçültülür, ızgaradaki her hücrenin koyuluğu ve ayrıntısı ölçülür.
// Boş cam açık renkli ve düzdür; doku daha koyu ve ayrıntılıdır. Eşiği geçenlerden biri rastgele seçilir.
async function rastgeleDoku() {
  const K = 400, { data, info } = await sharp(girdi, { limitInputPixels: false }).resize(K).greyscale().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, r = 12, adaylar = [];
  // Odak, en yakın kademe (genişliğin 1/10'u) görüntünün içinde kalacak kadar kenardan uzak olmalı
  const kx = Math.ceil(w / 20) + r, ky = Math.ceil(h / 20) + r;
  for (let cy = ky; cy <= h - ky; cy += 4) for (let cx = kx; cx <= w - kx; cx += 4) {
    let top = 0, kare = 0, n = 0;
    for (let y = cy - r; y < cy + r; y++) for (let x = cx - r; x < cx + r; x++) { const v = data[y * w + x]; top += v; kare += v * v; n++; }
    const ort = top / n, sapma = Math.sqrt(Math.max(0, kare / n - ort * ort));
    if (ort < 215 && sapma > 18) adaylar.push({ x: cx / w, y: cy / h });
  }
  if (!adaylar.length) throw new Error('Görüntüde doku bulunamadı');
  return adaylar[Math.floor(Math.random() * adaylar.length)];
}

const odak = bilgi.odak ? (([x, y]) => ({ x: Number(x), y: Number(y) }))(String(bilgi.odak).split(',')) : await rastgeleDoku();
const id = randomBytes(6).toString('hex'), klasor = `data/quiz/${id}`;
mkdirSync(klasor, { recursive: true });
const KESIR = [1 / 10, 1 / 5, 1 / 2.5, 1], OUT_W = 900, OUT_H = Math.round(OUT_W * H / W), gorseller = [];
for (const k of KESIR) {
  const cw = Math.round(W * k), ch = Math.round(H * k);
  const left = Math.min(W - cw, Math.max(0, Math.round(odak.x * W - cw / 2)));
  const top = Math.min(H - ch, Math.max(0, Math.round(odak.y * H - ch / 2)));
  const ad = randomBytes(8).toString('hex') + '.jpg';
  await sharp(girdi, { limitInputPixels: false }).extract({ left, top, width: cw, height: ch })
    .resize(OUT_W, OUT_H, { kernel: 'lanczos3' }).jpeg({ quality: 82, mozjpeg: true }).toFile(`${klasor}/${ad}`);
  gorseller.push(ad);
}
const havuz = JSON.parse(readFileSync('data/quiz/havuz.json', 'utf8'));
havuz.push({
  id, gorseller, cevap: bilgi.cevap, esanlam: bilgi.esanlam || [], boya: bilgi.boya || '', aciklama: bilgi.aciklama || '',
  kaynak: bilgi.kaynak, odak: { x: +odak.x.toFixed(3), y: +odak.y.toFixed(3) }, eklendi: new Date().toISOString().slice(0, 10)
});
writeFileSync('data/quiz/havuz.json', JSON.stringify(havuz, null, 1) + '\n');
console.log(`Soru eklendi: ${id} · ${bilgi.cevap} · odak ${odak.x.toFixed(3)},${odak.y.toFixed(3)} · ${W}x${H}`);
