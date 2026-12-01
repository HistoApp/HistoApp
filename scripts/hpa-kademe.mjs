// Human Protein Atlas (proteinatlas.org, CC BY-SA 4.0) sözlüğündeki normal doku H&E tam kesit görüntülerinden
// "yakından uzağa" 4 kademe üretir. Görüntüler Deep Zoom (DZI) karolarından birleştirilir.
// Kullanım: node scripts/hpa-kademe.mjs <çıktı klasörü> <doku1> [doku2 …]   (doku: kidney, liver, "lymph+node" …)
// Her doku için: <çıktı>/<doku>/{1,2,3,4}.jpg ve bilgi.json (görüntü adı, kaynak adresi, odak, boyut).
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const KOK = 'https://www.proteinatlas.org';
const UA = { 'User-Agent': 'HistoApp-quiz/1.0 (https://github.com/HistoApp/HistoApp; departmental histology quiz)' };
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function al(url, tur = 'text') {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) return tur === 'buf' ? Buffer.from(await r.arrayBuffer()) : tur === 'json' ? r.json() : r.text();
    await bekle(1000 * (i + 1));
  }
  throw new Error('İndirilemedi: ' + url);
}

// Sayfadaki "Normal …" adlı ilk görüntü (multiplex/IHC olanlar değil)
async function heGoruntusu(doku) {
  const h = await al(`${KOK}/learn/dictionary/normal/${doku}`);
  const l = [...h.matchAll(/id="img_(\d+)"[\s\S]{0,400}?class="link_text">([^<]+)</g)].map(m => ({ id: m[1], ad: m[2].trim() }));
  const he = l.find(x => /^normal\b/i.test(x.ad) && !/multiplex|ihc/i.test(x.ad)) || l.find(x => !/multiplex|ihc/i.test(x.ad));
  if (!he) throw new Error(`${doku}: H&E görüntüsü bulunamadı (${l.map(x => x.ad).join(', ')})`);
  const y = await al(`${KOK}/learn/dictionary_ajax.php?get=1&get_img=${he.id}&channels=`, 'json');
  const dziUrl = new URL(y.url, KOK).href;
  const x = await al(dziUrl);
  const a = n => Number((x.match(new RegExp(`${n}="(\\d+)"`)) || [])[1]);
  const fmt = (x.match(/Format="(\w+)"/) || [])[1] || 'jpg';
  return { ...he, sayfa: `${KOK}/learn/dictionary/normal/${doku}#${encodeURIComponent(he.ad.replace(/ /g, '-'))}`, dziUrl,
    W: a('Width'), H: a('Height'), T: a('TileSize'), O: a('Overlap') || 0, fmt, tiles: dziUrl.replace(/\.dzi(\?.*)?$/, '_files') };
}

// DZI seviyesi: en büyük seviye = ceil(log2(max(W,H))); seviye L'de ölçek 2^(L - maks)
const maksSeviye = g => Math.ceil(Math.log2(Math.max(g.W, g.H)));
// Tam çözünürlükteki (x,y,w,h) bölgeyi, genişliği hedef pikselin en az bu kadarı olacak seviyeden birleştirir
async function bolge(g, x, y, w, h, hedefW) {
  const M = maksSeviye(g);
  let L = M; while (L > 0 && w / 2 ** (M - L + 1) >= hedefW) L--;
  const s = 2 ** (M - L), lx = Math.floor(x / s), ly = Math.floor(y / s), lw = Math.ceil(w / s), lh = Math.ceil(h / s);
  const c0 = Math.floor(lx / g.T), c1 = Math.floor((lx + lw - 1) / g.T), r0 = Math.floor(ly / g.T), r1 = Math.floor((ly + lh - 1) / g.T);
  const parcalar = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const buf = await al(`${g.tiles}/${L}/${c}_${r}.${g.fmt}`, 'buf').catch(() => null);
    if (!buf) continue;
    // Karonun sol/üst kenarındaki örtüşme payı (ilk sütun/satırda yok)
    const ox = c ? g.O : 0, oy = r ? g.O : 0;
    const m = await sharp(buf).metadata();
    const kw = Math.min(g.T, m.width - ox), kh = Math.min(g.T, m.height - oy);
    parcalar.push({ input: await sharp(buf).extract({ left: ox, top: oy, width: kw, height: kh }).toBuffer(), left: c * g.T - lx, top: r * g.T - ly });
  }
  // Tuval: bölgeyi kapsayan karoların hepsi; sonra tam bölge kesilir
  const kanvasW = (c1 - c0 + 1) * g.T, kanvasH = (r1 - r0 + 1) * g.T;
  const ofsX = lx - c0 * g.T, ofsY = ly - r0 * g.T;
  const tuval = await sharp({ create: { width: kanvasW, height: kanvasH, channels: 3, background: '#ffffff' } })
    .composite(parcalar.map(p => ({ ...p, left: p.left + ofsX, top: p.top + ofsY }))).png().toBuffer();
  const lW = Math.ceil(g.W / s), lH = Math.ceil(g.H / s);
  return sharp(tuval).extract({ left: ofsX, top: ofsY, width: Math.min(lw, lW - lx), height: Math.min(lh, lH - ly) });
}

// Doku olan rastgele nokta: genel görünümde koyu ve ayrıntılı (boş cam değil) bir hücre seçilir
async function rastgeleDoku(g, kenarPay) {
  const genel = await (await bolge(g, 0, 0, g.W, g.H, 600)).resize(600).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = genel, w = info.width, h = info.height, r = 4, adaylar = [];
  const px = Math.ceil(kenarPay.x * w) + r, py = Math.ceil(kenarPay.y * h) + r;
  for (let cy = py; cy <= h - py; cy += 2) for (let cx = px; cx <= w - px; cx += 2) {
    let t = 0, k = 0, n = 0;
    for (let yy = cy - r; yy < cy + r; yy++) for (let xx = cx - r; xx < cx + r; xx++) { const v = data[yy * w + xx]; t += v; k += v * v; n++; }
    const o = t / n, sd = Math.sqrt(Math.max(0, k / n - o * o));
    if (o < 205 && sd > 12) adaylar.push({ x: cx / w, y: cy / h });
  }
  if (!adaylar.length) throw new Error('Doku bulunamadı');
  return adaylar[Math.floor(Math.random() * adaylar.length)];
}

const [, , cikti, ...dokular] = process.argv;
const OUT_W = 900, OUT_H = 600; // 3:2
for (const doku of dokular) {
  try {
    const g = await heGoruntusu(doku);
    // Kademe genişlikleri (tam çözünürlük pikseli): ~40x alanı, ~10x, ~4x, tüm kesit
    const genislik = [1200, 4800, 12000].filter(v => v < g.W * 0.6);
    while (genislik.length < 3) genislik.push(Math.round((genislik.at(-1) || 1200) * 2.5));
    const enGenis = genislik[2];
    const odak = await rastgeleDoku(g, { x: enGenis / 2 / g.W, y: enGenis / 3 / g.H });
    const klasor = `${cikti}/${doku}`; mkdirSync(klasor, { recursive: true });
    for (let i = 0; i < 3; i++) {
      const w = Math.min(genislik[i], g.W), h = Math.min(Math.round(w * 2 / 3), g.H);
      const x = Math.min(g.W - w, Math.max(0, Math.round(odak.x * g.W - w / 2))), y = Math.min(g.H - h, Math.max(0, Math.round(odak.y * g.H - h / 2)));
      await (await bolge(g, x, y, w, h, OUT_W)).resize(OUT_W, OUT_H, { fit: 'cover' }).jpeg({ quality: 84, mozjpeg: true }).toFile(`${klasor}/${i + 1}.jpg`);
    }
    // Tüm kesit: oran korunur, beyaz zemine ortalanır
    const tum = await (await bolge(g, 0, 0, g.W, g.H, OUT_W)).resize(OUT_W, OUT_H, { fit: 'contain', background: '#ffffff' }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
    writeFileSync(`${klasor}/4.jpg`, tum);
    writeFileSync(`${klasor}/bilgi.json`, JSON.stringify({ doku, ad: g.ad, id: g.id, sayfa: g.sayfa, W: g.W, H: g.H, odak, genislik }, null, 1));
    console.log(`✓ ${doku}: ${g.ad} ${g.W}×${g.H} odak ${odak.x.toFixed(3)},${odak.y.toFixed(3)}`);
  } catch (e) { console.error(`✗ ${doku}: ${e.message}`); }
}
