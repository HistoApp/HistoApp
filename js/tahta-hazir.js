// Laboratuvar tahtasından aktarılmış hazır tahtalar (fotoğraftan). "Örnek tahtaları ekle" ile bir kez içe alınır.
// Görülecek yapılar: her satır bir madde; "* " madde işareti, başta iki boşluk bir girinti.
export const HAZIR = [
  {
    baslik: 'Erkek Genital Sistem',
    konuAdlari: [['Tıp D1', 'Erkek Genital Sistemi'], ['Tıp D2', 'Erkek Genital Sistemi Histolojisi']],
    satirlar: [
      { no: '55-1, 55-a', organ: 'Testis', yapilar: '* Kapsül → t. vaginalis, t. albuginea, t. vaskuloza\n* Seminifer tübüller\n  → Sertoli hücresi\n  → Spermatojenik hücreler (spermatogonyum, primer–sekonder spermatosit, spermatit)\n* İnterstisyel alan → Leydig hücreleri (testosteron)\n! Sertoli: soluk oval çekirdek, belirgin çekirdekçik' },
      { no: '56', organ: 'Epididimis', yapilar: '* Yalancı çok katlı stereosilyalı prizmatik epitel\n  • Esas hücre  • Bazal hücre\n* Düz kas tabakası (sirküler, tek sıra)\n! Lümen düzgün, içinde sperm var' },
      { no: '54', organ: 'Duktus (vas) deferens', yapilar: '* Yalancı çok katlı stereosilyalı prizmatik epitel\n* Lamina propriya (fibroelastik bağ dokusu)\n* Kas tabakası (iç ve dış longitudinal, orta sirküler)\n* Tunika adventisya\n! Lümen yıldız şeklinde, kas tabakası çok kalın' },
      { no: '58', organ: 'Vezikula seminalis', yapilar: '* Yalancı çok katlı alçak prizmatik / kübik epitel\n* Lamina propriya (fibroelastik bağ dokusu)\n* Kas tabakası (içte sirküler, dışta longitudinal)\n* Tunika adventisya\n! Bal peteği gibi kıvrımlı mukoza, lümende pembe salgı' },
      { no: '57', organ: 'Prostat', yapilar: '* Kapsül (düzensiz sıkı bağ dokusu)\n* Bileşik tubuloalveolar bez\n* Prostat taşı (corpora amylacea)\n* Epitel değişkenlik gösterir (yassı, kübik, prizmatik)\n* Fibromusküler stroma' }
    ]
  },
  {
    baslik: 'Kadın Genital Sistem',
    konuAdlari: [['Tıp D1', 'Kadın Genital Sistem'], ['Tıp D2', 'Kadın Genital Sistem Histolojisi']],
    satirlar: [
      { no: '50 (1-2-3-4) H&E, 50-51 H&E', organ: 'Ovaryum', yapilar: '* Medulla → gevşek bağ dokusu\n* Korteks\n  → Germinal epitel\n  → T. albuginea (düzensiz sıkı bağ dokusu)\n  → Ovaryan foliküller\n    • Primordiyal folikül\n    • Unilaminer primer folikül\n    • Multilaminer primer folikül\n    • Sekonder folikül\n    • Tersiyer / Graaf folikülü\n  → Korpus luteum, korpus albikans' },
      { no: '51-1/2 H&E, 50-51 H&E', organ: 'Tuba uterina', yapilar: '* T. mukoza → tek katlı silli silindirik epitel\n  → Peg hücreleri (sekretuvar)\n  → Lamina propriya\n* T. muskularis → içte sirküler, dışta longitudinal düz kas tabakası\n* T. seroza\n! T. submukoza tabakası YOKTUR' },
      { no: '52-1/2 H&E', organ: 'Uterus', yapilar: '* Endometrium → tek katlı prizmatik epitel, lamina propriya\n  → Stratum funksiyonale ve bazale, uterus bezleri\n* Myometrium → longitudinal, sirküler, longitudinal düz kas tabakası\n* Perimetrium\n  → Ön yüz: T. adventisya\n  → Fundus ve arka yüz: T. seroza' }
    ]
  },
  {
    baslik: 'Üriner Sistem',
    konuAdlari: [['Tıp D2', 'Üriner Sistem Histolojisi']],
    satirlar: [
      { no: '28 (H&E)', organ: 'Böbrek', yapilar: '1) Kapsül\n2) Korteks\n  • Glomerül\n  • Bowman kapsülü (paryetal yaprak, visseral yaprak)\n  • Böbrek cisimciği (idrar ve damar kutbu)\n  • Proksimal kıvrıntılı tübüller\n  • Distal kıvrıntılı tübüller\n  • Makula densa (damar kutbunda)\n3) Medulla\n  • Toplayıcı tübüller\n  • Henle kulpu\n! Proksimal: fırçamsı kenar, pembe; distal: soluk, lümen geniş\n! İnce Henle kapillere benzer ama lümende eritrosit yok' },
      { no: '27 (H&E), 27-3 (Trikrom)', organ: 'Üreter', yapilar: '1) Tunika mukoza\n  • Çok katlı değişici epitel = ürotel\n  • Lamina propriya\n2) Tunika muskularis → içte longitudinal, dışta sirküler\n3) Tunika adventisya\n! Lümen yıldız şeklinde; submukoza yok\n! Duktus deferensten farkı: ürotel ve ince kas' },
      { no: '26 (H&E)', organ: 'Mesane', yapilar: '1) Tunika mukoza\n  • Çok katlı değişici epitel = ürotel\n  • Lamina propriya\n2) Tunika muskularis → içte longitudinal, ortada sirküler, dışta longitudinal\n3) Tunika seroza / adventisya\n! Boş mesanede ürotel kalın, kubbe hücreleri belirgin' }
    ]
  },
  {
    baslik: 'Ağız Boşluğu ve Tükürük Bezleri',
    konuAdlari: [['Tıp D2', 'Ağız Boşluğu Histolojisi: Dişler, Dudaklar, Yanaklar, Damak, Dil ve Tükürük Bezi']],
    satirlar: [
      { no: '41 H-E', organ: 'Dudak', yapilar: '* Kıllı deri bölgesi\n  → Kıl folikülü\n  → Ter bezi\n  → Glandula sebasea (yağ bezleri)\n* Kırmızı bölge\n* Oral mukoza' },
      { no: '43 H-E, 43-a Gümüşleme', organ: 'Dil', yapilar: '* Filiform papilla (ipliksi)\n* Foliat papilla (yapraksı)\n* Fungiform papilla (mantarsı)\n* Sirkumvallat papilla (von Ebner bezleri)\n* Çizgili kas tabakası' },
      { no: '25 H-E', organ: 'Parotis (saf seröz)', yapilar: '* Kapsül\n* Septalar ve lob, lobüller\n* İntralobüler ve interlobüler kanallar\n* Seröz asinüs (zimojen granüller)' },
      { no: '23 H-E', organ: 'Submandibular (mikst, seröz ağırlıklı)', yapilar: '* Kapsül\n* Septalar ve lob, lobüller\n* İntralobüler ve interlobüler kanallar\n* Seröz asinüs (zimojen granüller), müköz tübülüs' },
      { no: '24 H-E', organ: 'Sublingual (mikst, müköz ağırlıklı)', yapilar: '* Kapsül\n* Septalar ve lob, lobüller\n* İntralobüler ve interlobüler kanallar\n* Seröz asinüs (zimojen granüller), müköz tübülüs' }
    ]
  }
];

// Diş D1 Bağ Dokusu (laboratuvar tahtasından)
HAZIR.push({
  baslik: 'Bağ Dokusu',
  konuAdlari: [['Diş D1', 'Bağ Dokusu Histolojisi']],
  satirlar: [
    { no: '20-1', organ: 'Tendon', yapilar: '* Düzenli sıkı bağ dokusu' },
    { no: '21-1', organ: 'Umbilikal kord', yapilar: '* Embriyonik bağ dokusu / müköz bağ dokusu\n  → Wharton jölesi' },
    { no: '34-1', organ: 'Deri', yapilar: '* Papiller dermis → gevşek bağ dokusu → hücre çok, lif az\n* Retiküler dermis → düzensiz sıkı bağ dokusu → lif çok, hücre az' },
    { no: '33', organ: 'Aort', yapilar: '* Elastik lif' },
    { no: '6', organ: 'Dalak', yapilar: '* Retiküler lifler' }
  ]
});

// Diş D2 Ürogenital Sistem: Tıp tahtalarındaki üriner, erkek ve kadın genital satırlarının birleşimi
const bul = b => HAZIR.find(h => h.baslik === b).satirlar;
HAZIR.push({
  baslik: 'Ürogenital Sistem (Diş)',
  konuAdlari: [['Diş D2', 'Ürogenital Sistem Histolojisi']],
  satirlar: [...bul('Üriner Sistem'), ...bul('Erkek Genital Sistem'), ...bul('Kadın Genital Sistem')]
});

// Tıp D2 Özofagus ve Mide (laboratuvar tahtasından)
HAZIR.push({
  baslik: 'Özofagus ve Mide',
  konuAdlari: [['Tıp D2', 'Özofagus, Mide ve Endokrin Organların Histolojisi']],
  satirlar: [
    { no: '8, 8-9', organ: 'Özofagus', yapilar: '* Tunika mukoza\n  → Epitel: non-keratinize çok katlı yassı epitel (ÇKYE)\n  → L. propria: gevşek bağ dokusu – tübüler bezler (müköz)\n  → M. mukoza: ince düz kas tabakası\n* Tunika submukoza → düzensiz sıkı bağ dokusu, kan damarları, sinir pleksusları, özofageal bezler (tübüloasiner, müköz-seröz)\n* M. eksterna → içte sirküler, dışta longitudinal kas tabakası\n  • Üst 1/3 → çizgili\n  • Orta 1/3 → çizgili + düz\n  • Alt 1/3 → düz\n* T. adventisya / seroza → diyafragmayı geçene kadar adventisya, sonrası seroza\n! L. propriadaki tübüler bezler mideye yakın alt uçta' },
    { no: '13', organ: 'Mide', yapilar: '* Tunika mukoza\n  → Epitel: tek katlı prizmatik epitel\n  → L. propria: gevşek bağ dokusu – gastrik çukurcuklar – dallanmış tübüler bezler\n  → M. mukoza: düz kas tabakası\n* Tunika submukoza → düzensiz sıkı bağ dokusu, kan damarları, sinir pleksusları\n* M. eksterna\n  → İç: oblik\n  → Orta: sirküler → pilorda kalınlaşarak sfinkteri oluşturur\n  → Dış: longitudinal\n* T. seroza → ince mezotelyum\n! Ruga = mukoza + submukoza\n! M. eksternada içte oblik tabaka' }
  ]
});

// Tıp D2 İnce ve Kalın Barsaklar (laboratuvar tahtasından)
HAZIR.push({
  baslik: 'İnce ve Kalın Barsaklar',
  konuAdlari: [['Tıp D2', 'İnce ve Kalın Barsakların Histolojik Yapısı']],
  satirlar: [
    { no: '12, 15 (duodenum + jejunum ortak)', organ: 'Duodenum', yapilar: '* T. mukoza\n  → Epitel: tek katlı prizmatik – mikrovilluslu\n  → L. propria: barsak bezleri – basit tübüler\n* T. submukoza: Brunner bezleri – tübüloalveolar (Meissner pleksusu)\n* M. eksterna: içte sirküler, dışta longitudinal (myenterik pleksus)\n* T. seroza / adventisya\n! Brunner bezleri\n! Plika sirkülaris = T. mukoza + T. submukoza\n! Villus = mukozal parmaksı çıkıntı' },
    { no: '12, 15 (duodenum + jejunum ortak)', organ: 'Jejunum', yapilar: '* T. mukoza\n* T. submukoza (Meissner pleksusu)\n* M. eksterna (myenterik pleksus)\n* T. seroza\n! Brunner bezleri YOK! Peyer plakları YOK!\n! Plika sirkülarisler belirgin\n! Villuslar sık sayıda, daha uzun' },
    { no: '14', organ: 'İleum', yapilar: '* T. mukoza\n* T. submukoza → Peyer plakları (lenfoid yapı) (Meissner pleksusu)\n* M. eksterna (myenterik pleksus)\n* T. seroza\n! Peyer plakları' },
    { no: '16, 16-a (PAS)', organ: 'Kolon', yapilar: '* T. mukoza\n  → Epitel: tek katlı prizmatik – mikrovilluslu\n  → L. propria: Lieberkühn kriptaları – basit tübüler barsak bezleri\n* T. submukoza (Meissner pleksusu)\n* M. eksterna → içte sirküler, dışta longitudinal (myenterik pleksus)\n  → Dış longitudinal düz kasın kalınlaşması = tenia coli\n* T. seroza / adventisya\n! Villus YOK! Plika sirkülaris YOK!\n! Goblet (kadeh hücresi) ÇOK! (PAS çok iyi boyar)\n! Lieberkühn kriptaları, tenia coli' }
  ]
});

// Tıp D2 Lenforetiküler Sistem (laboratuvar tahtasından)
HAZIR.push({
  baslik: 'Lenforetiküler Sistem',
  konuAdlari: [['Tıp D2', 'Lenforetiküler Sistem Histolojisi']],
  satirlar: [
    { no: '18-1 (H-E)', organ: 'Lenf nodu', yapilar: '* Kapsül, trabekül, subkapsüler sinüs\n* Korteks\n  → Dış korteks → lenfatik foliküller → B lenfosit ağırlıkta\n  → İç korteks (parakorteks) → lenfatik folikül yok → T lenfosit ağırlıkta\n* Medulla\n  → Medüller kordon\n  → Medüller sinüs' },
    { no: '5-2 (H-E), 5-1 (H-E)', organ: 'Tonsilla palatina', yapilar: '* Nonkeratinize çok katlı yassı epitel\n* Kripta\n* Lenf follikülleri' },
    { no: '7-1 (H-E)', organ: 'Timus', yapilar: '* Kapsül, trabekül\n* Timik lobül\n  → Korteks → çok sayıda öncül T hücreleri + epitelyal retiküler hücreler\n  → Medulla → az sayıda olgun T hücreleri + epitelyal retiküler hücreler\n    • Hassall korpüskülü' },
    { no: '6-1 (H-E), 6-a (Gümüşleme)', organ: 'Dalak', yapilar: '* Kapsül, trabekül\n* Beyaz pulpa → lenf follikülü, santral arter, PALS\n* Kırmızı pulpa → splenik kordonlar (Billroth kordonları) + splenik sinüsler' },
    { no: '14-1 (H-E)', organ: 'İleum', yapilar: '* Peyer plakları' }
  ]
});

// Diş D2 Sindirim Sistemi (iki laboratuvar tahtasının birleşimi)
const TUKURUK = '* Kapsül, septalar\n* Lob ve lobüller\n* İntralobüler ve interlobüler kanallar';
HAZIR.push({
  baslik: 'Sindirim Sistemi (Diş)',
  konuAdlari: [['Diş D2', 'Sindirim Sistemi Histolojisi']],
  satirlar: [
    { no: '43-1, 43-2', organ: 'Dil', yapilar: '* Papillalar\n  → Filiform papilla → tat tomurcuğu yok!\n  → Fungiform papilla → tat tomurcuğu\n  → Foliat papilla → tat tomurcuğu\n  → Sirkumvallat papilla → tat tomurcuğu, von Ebner bezleri\n* Visseral çizgili kas\n! Filiform papillada tat tomurcuğu YOK!' },
    { no: '100', organ: 'Diş', yapilar: '* Mine (enamel)\n* Dentin\n* Pulpa\n* Sement\n* Taç, boyun, kök' },
    { no: '8-1, 8-9', organ: 'Özofagus', yapilar: '* Tunika mukoza\n  → Epitel → non-keratinize çok katlı yassı epitel\n  → Lamina propria → gevşek bağ dokusu\n  → Muskularis mukoza → ince düz kas\n* Tunika submukoza → düzensiz sıkı bağ dokusu, kan damarları, sinir pleksusları (Meissner) ve özofageal bezler\n* Tunika muskularis → içte sirküler, dışta longitudinal\n  • 1/3 → çizgili iskelet kası\n  • 1/3 → çizgili iskelet + düz kas\n  • 1/3 → düz kas\n  → Bu iki kas tabakası arasında → myenterik (Auerbach) pleksusu\n* Tunika adventisya / seroza → karın boşluğuna girene kadar adventisya, sonrası seroza' },
    { no: '13-1', organ: 'Mide', yapilar: '* T. mukoza\n  → Epitel → basit tek katlı prizmatik epitel\n  → L. propria\n  → M. mukoza\n* T. submukoza\n* T. muskularis → içte oblik, ortada sirküler, dışta longitudinal kas\n* T. seroza\n! Ruga (T. mukoza + T. submukoza)\n! İçte oblik kas tabakası' },
    { no: '12', organ: 'Duodenum', yapilar: '* T. mukoza\n  → Epitel → tek katlı mikrovilluslu prizmatik epitel + az sayıda goblet hücresi\n  → L. propria\n  → M. mukoza → ince düz kas\n* T. submukoza → düzensiz sıkı bağ dokusu, Brunner bezleri\n* T. muskularis → içte sirküler, dışta longitudinal\n* T. adventisya / seroza\n! Brunner bezleri\n! Plika sirkülaris (T. mukoza + T. submukoza)' },
    { no: '14', organ: 'Jejunum', yapilar: '* T. mukoza\n  → Epitel → tek katlı mikrovilluslu prizmatik epitel + goblet hücresi\n  → L. propria\n  → M. mukoza\n* T. submukoza\n* T. muskularis → içte sirküler, dışta longitudinal\n* T. seroza\n! Plika sirkülaris belirgin!' },
    { no: '14', organ: 'İleum', yapilar: '* T. mukoza\n  → Epitel → tek katlı mikrovilluslu prizmatik epitel + goblet hücresi\n  → L. propria → Peyer plakları!\n  → M. mukoza\n* T. submukoza\n* T. muskularis → içte sirküler, dışta longitudinal\n* T. seroza\n! Peyer plakları\n! Plika sirkülaris' },
    { no: '16-1', organ: 'Kolon', yapilar: '* T. mukoza\n  → Epitel → tek katlı mikrovilluslu prizmatik epitel\n  → L. propria\n  → M. mukoza\n* T. submukoza\n* T. muskularis → içte sirküler, dışta longitudinal\n* T. adventisya / seroza\n! Çok sayıda goblet hücresi\n! Lieberkühn kriptaları belirgin' },
    { no: '2', organ: 'Karaciğer', yapilar: '* Hepatositler ve sinüzoidler\n* Remak kordonları\n* Santral ven\n* Portal triad\n  → Hepatik arterin dalı\n  → Portal venin dalı\n  → Safra duktusu' },
    { no: '17', organ: 'Safra kesesi', yapilar: '* T. mukoza\n  → Epitel → tek katlı mikrovilluslu prizmatik epitel\n  → L. propria\n* T. muskularis\n* T. adventisya / seroza\n! Muskularis mukoza YOK! T. submukoza YOK!\n! Rokitansky-Aschoff sinüsleri' },
    { no: '22', organ: 'Pankreas', yapilar: TUKURUK + '\n* Endokrin → Langerhans adacıkları\n* Ekzokrin → saf seröz asinüs' },
    { no: '25', organ: 'Parotis (saf seröz)', yapilar: TUKURUK + '\n* Seröz asinüs\n! Saf seröz asinüs' },
    { no: '23', organ: 'Submandibular (mikst – seröz ağırlıklı)', yapilar: TUKURUK + '\n* Seröz asinüs, müköz tübülüs\n! Seröz ağırlıklı seromüköz bez' },
    { no: '24', organ: 'Sublingual (mikst – müköz ağırlıklı)', yapilar: TUKURUK + '\n* Seröz asinüs, müköz tübülüs\n! Müköz ağırlıklı seromüköz bez' }
  ]
});

// Tıp D2 Özofagus, Mide ve Endokrin Organlar — 15 Aralık 2026 uygulamasının tahtası
HAZIR.push({
  baslik: 'Özofagus, Mide ve Endokrin Organlar',
  konuAdlari: [['Tıp D2', 'Özofagus, Mide ve Endokrin Organların Histolojisi']],
  tarihler: ['2026-12-15'],
  satirlar: [
    { no: '38', organ: 'Hipofiz', yapilar: '* Adenohipofiz\n  → Pars distalis → kromofil, kromofob\n    • Kromofil → asidofilik → laktotrop, somatotrop\n    • Kromofil → bazofilik → kortikotrop, tirotrop, gonadotrop\n  → Pars intermedia\n  → Pars tuberalis\n* Nörohipofiz\n  → Pars nervoza → Hering cisimcikleri (akson demetleri) + pituisitler\n  → Pars infundibularis' },
    { no: '36', organ: 'Tiroid / Paratiroid', yapilar: '* Tiroid follikülleri → folikül hücreleri (kübik epitel)\n* Parafoliküler C hücreleri → kalsitonin\n* Paratiroid\n  → Şef (esas) hücreler\n  → Oksifilik hücreler' },
    { no: '35', organ: 'Adrenal bez', yapilar: '* Korteks\n  → Zona glomeruloza → mineralokortikoidler\n  → Zona fasikulata → glukokortikoidler\n  → Zona retikülaris → zayıf androjenler\n* Medulla → adrenalin, noradrenalin' },
    { no: '22', organ: 'Pankreas', yapilar: '* Endokrin pankreas → Langerhans adacıkları\n  → Alfa hücreleri → glukagon\n  → Beta hücreleri → insülin\n  → Delta hücreleri → somatostatin\n* Ekzokrin pankreas → saf seröz bez' },
    { no: '8 / 8-9', organ: 'Özofagus', yapilar: '* Tunika mukoza\n  → Nonkeratinize çok katlı yassı epitel\n  → Lamina propria (bağ doku + bez)\n  → Muskularis mukoza\n* Tunika submukoza (özofageal bezler)\n* Muskularis eksterna (içte sirküler, dışta longitudinal)\n* Tunika adventisya / seroza' },
    { no: '13', organ: 'Mide', yapilar: '* Tunika mukoza → tek katlı basit prizmatik epitel + LP + muskularis mukoza (ters Y şeklinde bezler)\n* Tunika submukoza\n* Muskularis eksterna (içte oblik, ortada sirküler, dışta longitudinal)\n* Tunika seroza' }
  ]
});

// Sinir sistemi (laboratuvar tahtası): Tıp D2 Sinir ve Duyu, Diş D2 Sinir ve Endokrin
HAZIR.push({
  baslik: 'Sinir Sistemi',
  konuAdlari: [['Tıp D2', 'Sinir ve Duyu Histolojisi: Cerebrum, Beyin Zarları, Ganglionlar, Periferik Sinirler'], ['Diş D2', 'Sinir ve Endokrin Sistem Histolojisi']],
  satirlar: [
    { no: '47-1 (H-E), 47-6 (Toluidin mavisi)', organ: 'Beyin (Cerebrum)', yapilar: '* Pia mater\n* Gri cevher\n  → Moleküler tabaka\n  → Dış granüler tabaka\n  → Dış piramidal tabaka\n  → İç granüler tabaka\n  → İç piramidal tabaka → Betz\'in dev piramidal hücreleri\n  → Multiform tabaka\n* Beyaz cevher → miyelinli aksonlar' },
    { no: '48-1 (H-E)', organ: 'Beyincik (Cerebellum)', yapilar: '* Pia mater\n* Gri cevher\n  → Moleküler tabaka\n  → Gangliyoner tabaka → Purkinje hücreleri\n  → Granüler tabaka\n* Beyaz cevher → miyelinli aksonlar' },
    { no: '45-1 (H-E), 45-a (Mallory), 45-b (Gümüşleme)', organ: 'Omurilik (Medulla spinalis)', yapilar: '* Pia mater\n* Beyaz cevher → miyelinli aksonlar\n* Gri cevher\n  → Ön boynuz → büyük multipolar motor nöronlar\n  → Arka boynuz → küçük, multipolar duyu nöronları\n  → Commissura grisea\n  → Canalis centralis → ependim hücreleri' },
    { no: '46-b (Van Gieson)', organ: 'Dorsal kök gangliyonu', yapilar: '* Psödounipolar nöronlar\n* Satellit = uydu = peyk hücreleri\n* Miyelinli aksonlar' },
    { no: '49-1 (H-E)', organ: 'Periferik sinir', yapilar: '* Endonöryum → bir sinir lifini sarar\n* Perinöryum → sinir demetlerini sarar\n* Epinöryum → tüm siniri sarar' }
  ]
});

// Endokrin organlar — 27 Aralık 2024 tahtası: Tıp D2 Özofagus, Mide ve Endokrin; Diş D2 Sinir ve Endokrin
HAZIR.push({
  baslik: 'Endokrin Organlar',
  konuAdlari: [['Tıp D2', 'Özofagus, Mide ve Endokrin Organların Histolojisi'], ['Diş D2', 'Sinir ve Endokrin Sistem Histolojisi']],
  tarihler: ['2024-12-27'],
  satirlar: [
    { no: '38-1 (H-E)', organ: 'Hipofiz (Pituiter bez)', yapilar: '* Adenohipofiz → glandüler epitelyal doku\n  → Pars distalis\n  → Pars tuberalis\n  → Pars intermedia\n* Nörohipofiz → nöral doku\n  → Pars nervosa\n  → İnfundibulum' },
    { no: '35-3 (H-E)', organ: 'Adrenal bez (Sürrenal bez, böbreküstü bezi)', yapilar: '* Kapsül (düzensiz sıkı bağ dokusu)\n* Parankim\n  → Korteks (%90) → steroid hormonlar\n  → Medulla (%10) → katekolaminler → kromaffin hücreler\n* Korteks\n  • Zona glomerulosa\n  • Zona fasikülata\n  • Zona retikülaris' },
    { no: '36-1, 36-2, 36-3, 36-4, 36-5 (H-E)', organ: 'Tiroid / Paratiroid', yapilar: '* Tiroid\n  → İnce kapsül (düzensiz sıkı bağ dokusu)\n  → Stroma (retiküler bağ dokusu)\n  → Tiroid follikülleri → foliküler epitel, kolloid\n* Paratiroid → parankimde\n  → Esas hücre → PTH\n  → Oksifil hücreler' }
  ]
});

// Tıp D2 Karaciğer, Safra Kesesi ve Pankreas (laboratuvar tahtası)
HAZIR.push({
  baslik: 'Karaciğer, Safra Kesesi ve Pankreas',
  konuAdlari: [['Tıp D2', 'Karaciğer, Safra Kanalları, Safra Kesesi ve Pankreas Histolojisi']],
  satirlar: [
    { no: '2-1 (H-E), 2-a (PAS)', organ: 'Karaciğer', yapilar: '* Glisson kapsülü (düzensiz sıkı bağ doku)\n* İnterlobüler septum\n* Hepatik lobüller\n* Remak kordonları (hepatik hücre plakları)\n* Hepatik sinüzoidler\n* Santral ven (vena santralis)\n* Portal alan (interlobüler alan) → içinde portal triad\n  → A. hepatika\'nın bir dalı\n  → V. porta\'nın bir dalı\n  → Safra duktusu\n* Not: Disse aralığı (perisinüzoidal aralık) → içinde\n  → Ito hücresi (hepatik stellat hücre)\n  → Hepatosit mikrovillusları\n  → Lenfatik sıvı\n! Portal triad' },
    { no: '17 (H-E)', organ: 'Safra kesesi', yapilar: '* Tunika mukoza → dallanan mukozal kıvrımlar\n  → Tek katlı mikrovilluslu prizmatik epitel\n  → Lamina propria\n* Muskularis eksterna → sirküler düz kas\n  → Lamina perimuskularis (perimusküler tabaka)\n* Tunika adventisya / seroza → karaciğere yapışık üst yüzde adventisya, serbest alt yüzde seroza\n! Muskularis mukoza yok! Tunika submukoza yok!\n! Longitudinal kas yok!' },
    { no: '22 (H-E)', organ: 'Pankreas', yapilar: '* Kapsül\n* Septum\n* Lobüller\n* Seröz asinüs\n* Seröz asiner hücre\n* Sentroasiner hücre\n* İnterkalar duktus\n* İnterlobüler duktus\n* Langerhans adacığı\n  → A → glukagon\n  → B → insülin\n  → D → somatostatin\n  → Minör hücre tipleri: PP (pankreatik polipeptit), VIP (vazoaktif intestinal peptit)' }
  ]
});
