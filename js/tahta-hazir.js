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
