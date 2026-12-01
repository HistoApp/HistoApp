// Histology Guide (histologyguide.com) sanal mikroskop bağlantıları.
// Sorenson & Brelje'nin (University of Minnesota) sanal preparat kutusundaki preparatlara sadece bağlantı verilir;
// görüntüler kopyalanmaz, uygulama içinde gösterilmez. Bağlantılar yeni sekmede açılır.
//
// Eşleştirme arşivdeki "organ" adına göre yapılır (küçük harf, Türkçe). Liste sırayla denenir, ilk eşleşen kural
// kullanılır; bu yüzden özel adlar (ör. "trakea-özofagus") genelden ("trakea") önce gelir.
// boya: arşivdeki boya bu ifadeye uyuyorsa o preparat listenin başına alınır.

const HG = 'https://histologyguide.com/slideview/';
const s = (kod, ad, boya, yol, boyaUyar) => ({ kod, ad, boya, url: HG + yol, boyaUyar });

const KURALLAR = [
  [/trakea-özofagus|trakea-ozofagus/, [s('MH 110', 'Trachea and Esophagus', 'H&E', 'MH-110-trachea-and-esophagus/17-slide-1.html')]],
  [/trakea/, [s('MH 136', 'Trachea', 'H&E', 'MH-136-trachea/17-slide-1.html'), s('MHS 222', 'Trachea', 'H&E', 'MHS-222-trachea/17-slide-1.html')]],
  [/özofagus|ozofagus/, [s('MH 109', 'Esophagus (middle third)', 'H&E', 'MH-109-esophagus/14-slide-1.html'), s('MHS 234', 'Esophagus (lower third)', 'H&E', 'MHS-234-esophagus/14-slide-1.html')]],
  [/larinks/, [s('MH 135', 'Larynx', 'H&E', 'MH-135-larynx/17-slide-1.html'), s('MH 038-039', 'Epiglottis', 'H&E/Verhoeff', 'MH-038-039-epiglottis/17-slide-1.html')]],
  [/akciğer|akciger/, [s('MH 138', 'Lung', 'H&E', 'MH-138-lung/17-slide-1.html'), s('MH 139', 'Lung', 'H&E', 'MH-139-lung/17-slide-1.html')]],

  [/aort/, [s('MH 065-066', 'Aorta and Vena Cava', 'H&E/Verhoeff', 'MH-065-066-aorta-and-vena-cava/09-slide-1.html', /verhoeff|orsein|elastik/i), s('MHS 244', 'Elastic Artery', 'Aldehyde Fuchsin', 'MHS-244-elastic-artery/09-slide-1.html')]],
  [/vena cava/, [s('MH 065-066', 'Aorta and Vena Cava', 'H&E/Verhoeff', 'MH-065-066-aorta-and-vena-cava/09-slide-1.html')]],
  [/purkinje/, [s('MHS 245', 'Heart – Purkinje fibers', 'H&E', 'MHS-245-heart/09-slide-1.html'), s('MH 073-074', 'Heart – Purkinje fibers', 'H&E/PTAH', 'MH-073-074-heart/09-slide-2.html')]],
  [/kalp/, [s('MH 070', 'Heart (ventricles)', 'H&E', 'MH-070-heart/09-slide-1.html'), s('MH 069', 'Heart (atria)', 'H&E', 'MH-069-heart/09-slide-1.html')]],

  [/timus/, [s('MH 079', 'Thymus', 'H&E', 'MH-079-thymus/10-slide-1.html'), s('MHS 210', 'Thymus', 'H&E', 'MHS-210-thymus/10-slide-1.html')]],
  [/dalak/, [s('MH 085', 'Spleen', 'H&E', 'MH-085-spleen/10-slide-1.html'), s('MHS 293', 'Spleen – reticular fibers', 'Silver', 'MHS-293-spleen/03-slide-1.html', /gümüş|gumus|silver/i)]],
  [/tonsil/, [s('MH 081a', 'Palatine Tonsil', 'H&E', 'MH-081a-palatine-tonsil/10-slide-1.html')]],
  [/lenf/, [s('MH 076-077-078', 'Lymph Node', 'H&E/Azan/Silver', 'MH-076-077-078-lymph-node/10-slide-1.html')]],

  [/kıllı deri|killi deri|saçlı|kafa derisi/, [s('MH 086b', 'Scalp (hair follicles)', 'H&E', 'MH-086b-scalp/11-slide-1.html')]],
  [/kalın deri|kalin deri/, [s('MH 091', 'Thick Skin', 'H&E', 'MH-091-thick-skin/11-slide-1.html'), s('MHS 235', 'Thick Skin', 'H&E', 'MHS-235-thick-skin/11-slide-1.html')]],
  [/ter bezi/, [s('MH 091', 'Thick Skin (sweat glands)', 'H&E', 'MH-091-thick-skin/11-slide-1.html')]],
  [/deri/, [s('MH 090', 'Thin Skin', 'H&E', 'MH-090-thin-skin/11-slide-1.html'), s('MH 091', 'Thick Skin', 'H&E', 'MH-091-thick-skin/11-slide-1.html')]],

  [/parotis/, [s('MH 094', 'Parotid', 'H&E', 'MH-094-parotid/12-slide-1.html')]],
  [/submandib/, [s('MH 095', 'Submandibular Gland', 'H&E', 'MH-095-submandibular-gland/12-slide-1.html')]],
  [/sublingu/, [s('MH 096', 'Sublingual Gland', 'H&E', 'MH-096-sublingual-gland/12-slide-1.html'), s('MHS 265', 'Sublingual Gland', 'H&E', 'MHS-265-sublingual-gland/12-slide-1.html')]],
  [/pankreas/, [s('MH 131', 'Pancreas', 'H&E', 'MH-131-pancreas/12-slide-1.html'), s('MHS 211', 'Pancreas', 'H&E', 'MHS-211-pancreas/12-slide-1.html')]],

  [/hipofiz/, [s('MH 149', 'Pituitary', 'H&E', 'MH-149-pituitary/13-slide-1.html'), s('MH 150a', 'Pituitary', 'Azan', 'MH-150a-pituitary/13-slide-1.html')]],
  [/tiroid/, [s('MH 151', 'Thyroid', 'H&E', 'MH-151-thyroid/13-slide-1.html'), s('MHS 209', 'Thyroid – Parathyroid – Thymus', 'H&E', 'MHS-209-thyroid-parathyroid-thymus/13-slide-1.html')]],
  [/paratiroid/, [s('MH 154', 'Parathyroid', 'H&E', 'MH-154-parathyroid/13-slide-1.html')]],
  [/böbreküstü|bobrekustu|adrenal/, [s('MH 155a', 'Adrenal Gland', 'H&E', 'MH-155a-adrenal/13-slide-1.html'), s('MHS 216', 'Adrenal Gland', 'H&E', 'MHS-216-adrenal/13-slide-1.html')]],

  [/dil\b/, [s('MH 108', 'Tongue (foliate papillae, taste buds)', 'H&E', 'MH-108-tongue/14-slide-1.html'), s('MHS 264', 'Tongue (circumvallate papillae)', 'H&E', 'MHS-264-tongue/14-slide-1.html'), s('MHS 201', 'Tongue (filiform papillae)', 'H&E', 'MHS-201-tongue/14-slide-1.html')]],
  [/mide/, [s('MH 112', 'Fundic Stomach', 'H&E', 'MH-112-fundic-stomach/14-slide-1.html'), s('MH 115', 'Pyloric Stomach', 'H&E', 'MH-115-pyloric-stomach/14-slide-1.html')]],
  [/duodenum-jej/, [s('MHS 272', 'Duodenum', 'H&E', 'MHS-272-duodenum/14-slide-1.html'), s('MHS 219', 'Jejunum', 'H&E', 'MHS-219-jejunum/14-slide-1.html')]],
  [/duodenum/, [s('MHS 272', 'Duodenum', 'H&E', 'MHS-272-duodenum/14-slide-1.html'), s('MH 116', 'Gastroduodenal Junction', 'H&E', 'MH-116-pyloroduodenal-junction/14-slide-1.html')]],
  [/jejenum-ileum|jejunum-ileum/, [s('MH 118', 'Small Intestine (ileum, jejunum, duodenum)', 'H&E', 'MH-118-small-intestine/14-slide-1.html'), s('MH 119', 'Ileum', 'H&E', 'MH-119-ileum/14-slide-1.html')]],
  [/jejenum|jejunum/, [s('MHS 219', 'Jejunum', 'H&E', 'MHS-219-jejunum/14-slide-1.html'), s('MHS 248', 'Jejunum', "Masson's trichrome", 'MHS-248-jejunum/14-slide-1.html', /trikrom|masson/i)]],
  [/ileum/, [s('MH 119', 'Ileum', 'H&E', 'MH-119-ileum/14-slide-1.html'), s('MHS 273', 'Ileum', 'H&E', 'MHS-273-ileum/14-slide-1.html')]],
  [/ince bağırsak|ince bagirsak/, [s('MH 118', 'Small Intestine (ileum, jejunum, duodenum)', 'H&E', 'MH-118-small-intestine/14-slide-1.html')]],
  [/kalın bağırsak|kalin bagirsak|kolon/, [s('MH 123', 'Colon', 'H&E', 'MH-123-colon/14-slide-1.html'), s('MHS 274', 'Colon', 'H&E', 'MHS-274-colon/14-slide-1.html')]],
  [/appendiks/, [s('MH 122', 'Appendix', 'H&E', 'MH-122-appendix/14-slide-1.html'), s('MHS 221', 'Appendix', 'H&E', 'MHS-221-appendix/14-slide-1.html')]],
  [/rektum/, [s('MHS 275', 'Rectum', 'H&E', 'MHS-275-rectum/14-slide-1.html')]],
  [/karaciğer|karaciger/, [s('MH 126b', 'Liver', 'H&E', 'MH-126b-liver/15-slide-1.html'), s('MHS 206', 'Liver', 'H&E', 'MHS-206-liver/15-slide-1.html'), s('MH 128', 'Liver – glycogen', 'PAS', 'MH-128-liver/15-slide-1.html', /pas/i)]],
  [/safra kesesi/, [s('MH 130a', 'Gallbladder', 'H&E', 'MH-130a-gallbladder/15-slide-1.html')]],

  [/böbrek|bobrek/, [s('MH 143', 'Kidney', 'H&E', 'MH-143-kidney/16-slide-1.html'), s('MH 141a', 'Kidney (nephron)', 'H&E', 'MH-141a-kidney/16-slide-1.html')]],
  [/üreter|ureter/, [s('MH 146', 'Ureter', 'H&E', 'MH-146-ureter/16-slide-1.html'), s('MHS 215', 'Ureter', 'H&E', 'MHS-215-ureter/16-slide-1.html')]],
  [/mesane/, [s('MH 147', 'Bladder', 'H&E', 'MH-147-bladder/16-slide-1.html'), s('MH 018', 'Transitional epithelium (relaxed & stretched)', 'H&E', 'MH-018-transitional-epithelia/16-slide-1.html')]],

  [/ovaryum-tuba|over-tuba/, [s('MHS 224', 'Ovary and Oviduct', 'H&E', 'MHS-224-ovary-and-oviduct/18-slide-1.html')]],
  [/ovaryum|over\b/, [s('MH 160a', 'Ovary', 'H&E', 'MH-160a-ovary/18-slide-1.html'), s('MHS 259', 'Ovary', 'H&E', 'MHS-259-ovary/18-slide-1.html'), s('MH 163', 'Corpus Luteum', 'H&E', 'MH-163-ovary/18-slide-1.html')]],
  [/tuba/, [s('MH 171', 'Oviduct', 'H&E', 'MH-171-oviduct/18-slide-1.html'), s('MHS 217', 'Oviduct', 'H&E', 'MHS-217-oviduct/18-slide-1.html')]],
  [/uterus/, [s('MH 165', 'Uterus (proliferative phase)', 'H&E', 'MH-165-uterus/18-slide-1.html'), s('MHS 254', 'Uterus (mid-secretory phase)', 'H&E', 'MHS-254-uterus/18-slide-1.html')]],
  [/serviks/, [s('MH 172', 'Cervix', 'H&E', 'MH-172-cervix/18-slide-1.html')]],
  [/vajina|vagina/, [s('MH 173', 'Vagina', 'H&E', 'MH-173-vagina/18-slide-1.html')]],
  [/plasenta/, [s('MH 175', 'Placenta', 'H&E', 'MH-175-placenta/18-slide-1.html')]],
  [/umbilikal|umblikal|göbek kordonu/, [s('MHS 241', 'Umbilical Cord', 'H&E', 'MHS-241-umbilical-cord/18-slide-1.html')]],
  [/meme/, [s('MH 174b', 'Mammary Gland (resting and lactating)', 'H&E', 'MH-174b-mammary-gland/18-slide-1.html')]],

  [/testis-epididim/, [s('MHS 204', 'Testis and Epididymis', 'H&E', 'MHS-204-testis-and-epididymis/19-slide-1.html'), s('MH 185', 'Epididymis', 'H&E', 'MH-185-epididymis/19-slide-1.html')]],
  [/testis/, [s('MH 178a', 'Testis (neonatal and adult)', 'H&E', 'MH-178a-testis/19-slide-1.html'), s('MHS 267', 'Testis and Epididymis', 'H&E', 'MHS-267-testis-and-epididymis/19-slide-1.html')]],
  [/epididim/, [s('MH 185', 'Epididymis', 'H&E', 'MH-185-epididymis/19-slide-1.html')]],
  [/duktus deferens|ductus deferens/, [s('MH 181', 'Ductus Deferens', 'H&E', 'MH-181-ductus-deferens/19-slide-1.html')]],
  [/prostat/, [s('MH 183', 'Prostate', 'H&E', 'MH-183-prostate/19-slide-1.html')]],
  [/vezikula|seminal/, [s('MHS 256', 'Seminal Vesicle', 'H&E', 'MHS-256-seminal-vesicle/19-slide-1.html')]],

  [/spinal gangliyon|spinal ganglion|arka kök/, [s('MH 050', 'Dorsal Root Ganglion', 'H&E', 'MH-050-dorsal-root-ganglion/06-slide-1.html'), s('MH 047', 'Spinal cord – dorsal root ganglion', 'H&E', 'MH-047-spinal-cord/06-slide-2.html')]],
  [/medulla spinalis|omurilik/, [s('MH 047', 'Spinal Cord', 'H&E', 'MH-047-spinal-cord/06-slide-1.html'), s('MHS 240', 'Spinal Cord', 'H&E', 'MHS-240-spinal-cord/06-slide-1.html'), s('UCSF 163', 'Spinal Cord (Nissl substance)', 'Cresyl violet', 'UCSF-163-spinal-cord/06-slide-1.html', /viyole|violet|nissl/i)]],
  [/^beyincik/, []], // Histology Guide'da beyincik preparatı yok
  [/beyin/, [s('MHS 283', 'Brain (Nissl substance)', 'Cresyl violet', 'MHS-283-brain/06-slide-1.html'), s('MHS 284', 'Brain (Golgi method)', 'Golgi', 'MHS-284-brain/06-slide-1.html')]],
  [/periferik sinir|sinir/, [s('MH 052', 'Peripheral Nerve', 'H&E', 'MH-052-peripheral-nerve/06-slide-1.html'), s('MHS 239', 'Peripheral Nerve', "Masson's trichrome", 'MHS-239-peripheral-nerve/06-slide-1.html', /trikrom|masson/i)]],

  [/yayma|kan\b/, [s('MH 033', 'Blood Smear', "Wright's stain", 'MH-033-blood-smear/07-slide-1.html'), s('MH 033hr', 'Blood Smear (high resolution)', "Wright's stain", 'MH-033hr-blood-smear/07-slide-1.html')]],
  [/çizgili kas|cizgili kas|iskelet kas/, [s('MH 055a', 'Skeletal Muscle', 'H&E', 'MH-055a-skeletal-muscle/04-slide-1.html'), s('UCSF 118', 'Skeletal Muscle (longitudinal)', 'PTAH', 'UCSF-118-skeletal-muscle/04-slide-1.html')]],
  [/düz kas|duz kas/, [s('MH 053', 'Smooth Muscle', 'H&E', 'MH-053-smooth-muscle/04-slide-1.html')]],
  [/elastik/, [s('MH 024-025-026', 'Mesentery – collagen and elastic fibers', 'H&E/Azan/Verhoeff', 'MH-024-025-026-mesentery/03-slide-1.html'), s('MHS 244', 'Elastic Artery', 'Aldehyde Fuchsin', 'MHS-244-elastic-artery/09-slide-1.html')]],
  [/gevşek bağ|gevsek bag/, [s('MH 024', 'Mesentery – loose connective tissue', 'H&E', 'MH-024-mesentery/03-slide-2.html'), s('MHS 260', 'Mesentery', 'H&E', 'MHS-260-mesentery/03-slide-1.html')]],
  [/yağ doku|yag doku/, [s('MH 024', 'Mesentery – white adipocytes', 'H&E', 'MH-024-mesentery/03-slide-3.html'), s('VH 010', 'Brown Fat', 'H&E', 'VH-010-brown-fat/03-slide-1.html')]],
  [/tendon/, [s('MH 029a', 'Tendon', 'H&E', 'MH-029a-tendon/03-slide-1.html')]],
  [/kıkırdak|kikirdak/, [s('MH 136', 'Trachea – hyaline cartilage', 'H&E', 'MH-136-trachea/05-slide-1.html'), s('MH 038-039', 'Epiglottis – elastic cartilage', 'H&E/Verhoeff', 'MH-038-039-epiglottis/05-slide-1.html')]],
  [/kemik/, [s('MH 043', 'Cancellous and Compact Bone', 'H&E', 'MH-043-cancellous-and-compact-bone/05-slide-1.html'), s('MH 044', 'Ground Bone', '—', 'MH-044-ground-bone/05-slide-1.html')]]
];

const kucuk = t => String(t || '').toLocaleLowerCase('tr');

// Bir preparat (organ + boya) için önerilen sanal preparatlar; boyası uyan öne alınır
export function sanalPreparatlar(organ, boya = '') {
  const o = kucuk(organ);
  const k = KURALLAR.find(([re]) => re.test(o));
  if (!k) return [];
  const l = k[1];
  return [...l.filter(x => x.boyaUyar && x.boyaUyar.test(boya)), ...l.filter(x => !(x.boyaUyar && x.boyaUyar.test(boya)))];
}

// Bağlantı listesi (HTML). Kaynak notu her listenin altında yazar.
export function sanalHtml(liste, esc) {
  if (!liste.length) return '';
  return `<ul class="plain sanal">${liste.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">🔬 ${esc(x.kod)} · ${esc(x.ad)}</a> <span class="note">${esc(x.boya)}</span></li>`).join('')}</ul>
    <p class="note" style="margin-top:4px">Histology Guide (Sorenson &amp; Brelje, University of Minnesota) sanal mikroskobunda yeni sekmede açılır.</p>`;
}
