// hpa-kademe.mjs çıktısındaki onaylı dokuları Günün preparatı havuzuna ekler.
// Kullanım: node scripts/hpa-havuza-ekle.mjs <önizleme klasörü> <doku1> [doku2 …]
// Görseller rastgele adlarla data/quiz/<id>/ altına kopyalanır; cevaplar aşağıdaki listeden gelir.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const BILGI = {
  appendix: ['Appendiks', ['Apendiks', 'Appendix'], 'Lamina propriada çok sayıda lenfoid folikül, villus yok, dar ve düzensiz lümen.'],
  cerebellum: ['Beyincik', ['Serebellum', 'Cerebellum'], 'Folialar: moleküler tabaka, Purkinje hücreleri ve yoğun granüler tabaka.'],
  bronchus: ['Bronş', ['Bronkus', 'Bronchus'], 'Hiyalin kıkırdak plakları, seromüköz bezler ve solunum epiteli.'],
  'adrenal+gland': ['Böbreküstü bezi', ['Adrenal bez', 'Sürrenal'], 'Korteks (zona glomeruloza, fasikülata, retikülaris) ve medulla.'],
  'skeletal+muscle': ['Çizgili kas', ['İskelet kası'], 'Periferik çekirdekli, enine çizgilenme gösteren uzun kas lifleri.'],
  spleen: ['Dalak', ['Lien'], 'Beyaz pulpa (santral arterli lenfoid foliküller) ve kırmızı pulpa.'],
  skin: ['Deri', ['Deri (ince)', 'Deri (kalın)', 'Anal deri'], 'Çok katlı yassı keratinize epitel ve altında dermis (anal bölge derisi).'],
  epididymis: ['Epididimis', ['Epididymis'], 'Düzgün lümenli kanallar, stereosilyalı psödostratifiye epitel; lümende sperm.'],
  liver: ['Karaciğer', ['Hepar'], 'Hepatosit kordonları, sinüzoidler, santral venler ve portal alanlar.'],
  'lymph+node': ['Lenf düğümü', ['Lenf nodu', 'Lenf bezi'], 'Kapsül, subkapsüler sinüs, kortekste lenfoid foliküller ve medulla.'],
  breast: ['Meme', ['Meme bezi', 'Glandula mammaria'], 'Yağ ve bağ dokusu içinde terminal duktal-lobüler birimler.'],
  ovary: ['Ovaryum', ['Over', 'Yumurtalık'], 'Yoğun hücreli iğsi stroma; folikül ve korpus yapıları.'],
  esophagus: ['Özofagus', ['Yemek borusu'], 'Keratinize olmayan çok katlı yassı epitel, submukoza ve kas tabakası.'],
  pancreas: ['Pankreas', [], 'Seröz asinüsler arasında açık renkli Langerhans adacıkları.'],
  placenta: ['Plasenta', [], 'Koryon villusları ve aralarındaki intervillöz alan.'],
  prostate: ['Prostat', [], 'Papiller kıvrımlı tübüloalveoler bezler ve fibromüsküler stroma.'],
  testis: ['Testis', [], 'Seminifer tübüllerde spermatogenik seri ve Sertoli hücreleri; interstisyumda Leydig hücreleri.'],
  'thyroid+gland': ['Tiroid', ['Tiroid bezi'], 'Kolloid dolu foliküller ve tek katlı folikül epiteli.'],
  tonsil: ['Tonsilla palatina', ['Tonsil', 'Bademcik', 'Palatin tonsil'], 'Çok katlı yassı epitelle örtülü kriptalar ve germinal merkezli lenfoid foliküller.'],
  'fallopian+tube': ['Tuba uterina', ['Fallop tüpü', 'Ovidukt'], 'Dallanan mukoza kıvrımları; silyalı ve salgı hücreli tek katlı epitel.'],
  'salivary+gland': ['Tükürük bezi', ['Submandibular bez', 'Parotis', 'Sublingual bez'], 'Seröz ve müköz asinüsler, çizgili ve boşaltıcı kanallar.'],
  duodenum: ['Duodenum', ['Onikiparmak bağırsağı'], 'Villuslar, kriptalar ve submukozada Brunner bezleri.'],
  colon: ['Kalın bağırsak', ['Kolon'], 'Villus yok; goblet hücresinden zengin düz kriptalar.'],
  stomach: ['Mide', [], 'Mide bezleri, foveolalar ve kalın kas tabakası.'],
  rectum: ['Rektum', ['Kalın bağırsak'], 'Goblet hücresinden zengin uzun kriptalar; villus yok.'],
  'small+intestine': ['İnce bağırsak', ['Jejunum', 'İleum'], 'Villuslar, kriptalar ve lamina propriada lenfoid doku.'],
  kidney: ['Böbrek', ['Ren'], 'Kortekste glomerüller ve kıvrıntılı tübüller, medullada düz tübüller.']
};
const LISANS = { lisans: 'CC BY-SA 4.0', lisansUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', yazar: 'Human Protein Atlas (proteinatlas.org)' };

const [, , kaynak, ...dokular] = process.argv;
const havuz = JSON.parse(readFileSync('data/quiz/havuz.json', 'utf8'));
for (const doku of dokular) {
  const b = BILGI[doku]; if (!b) { console.error('Bilgi yok:', doku); process.exit(1); }
  const k = `${kaynak}/${doku}`; if (!existsSync(`${k}/1.jpg`)) { console.error('Görsel yok:', k); process.exit(1); }
  const meta = JSON.parse(readFileSync(`${k}/bilgi.json`, 'utf8'));
  const id = randomBytes(6).toString('hex'), hedef = `data/quiz/${id}`; mkdirSync(hedef, { recursive: true });
  const gorseller = [1, 2, 3, 4].map(i => { const ad = randomBytes(8).toString('hex') + '.jpg'; copyFileSync(`${k}/${i}.jpg`, `${hedef}/${ad}`); return ad; });
  havuz.push({ id, gorseller, cevap: b[0], esanlam: b[1], boya: 'H&E', aciklama: b[2],
    kaynak: { ad: `${meta.ad} (Human Protein Atlas sözlüğü)`, url: meta.sayfa, ...LISANS },
    odak: { x: +meta.odak.x.toFixed(3), y: +meta.odak.y.toFixed(3) }, eklendi: new Date().toISOString().slice(0, 10) });
  console.log('+', b[0]);
}
// Aynı türden sorular art arda gelmesin diye karıştır
for (let i = havuz.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [havuz[i], havuz[j]] = [havuz[j], havuz[i]]; }
writeFileSync('data/quiz/havuz.json', JSON.stringify(havuz, null, 1) + '\n');
console.log('Havuzda', havuz.length, 'soru');
