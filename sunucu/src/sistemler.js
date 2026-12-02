// Günün preparatı: organ → sistem eşleştirmesi (tahmin aynı sistemdeyse sarı ipucu).
// Sadece sunucuda kullanılır; cevabın sistemi telefona ancak aynı sistemden bir tahmin yapılınca "sarı" olarak yansır.
export const SISTEMLER = {
  'Sindirim': ['Dil', 'Dudak', 'Özofagus', 'Mide', 'Duodenum', 'Jejunum', 'İleum', 'İnce bağırsak', 'Kalın bağırsak', 'Kolon', 'Rektum',
    'Appendiks', 'Karaciğer', 'Safra kesesi', 'Pankreas', 'Tükürük bezi', 'Parotis', 'Submandibular bez', 'Sublingual bez'],
  'Solunum': ['Akciğer', 'Bronş', 'Bronşiyol', 'Trakea', 'Larinks', 'Burun mukozası'],
  'Üriner': ['Böbrek', 'Üreter', 'Mesane', 'Üretra'],
  'Erkek üreme': ['Testis', 'Epididimis', 'Duktus deferens', 'Prostat', 'Vezikula seminalis', 'Penis'],
  'Dişi üreme': ['Ovaryum', 'Tuba uterina', 'Uterus', 'Serviks', 'Vajina', 'Plasenta', 'Umbilikal kord', 'Meme'],
  'Endokrin': ['Hipofiz', 'Tiroid', 'Paratiroid', 'Böbreküstü bezi', 'Epifiz'],
  'Lenfoid ve kan': ['Lenf düğümü', 'Dalak', 'Timus', 'Tonsilla palatina', 'Kemik iliği', 'Kan yayması'],
  'Sinir': ['Beyin', 'Beyincik', 'Medulla spinalis', 'Periferik sinir', 'Spinal gangliyon'],
  'Dolaşım': ['Kalp', 'Aort', 'Vena cava', 'Arter', 'Ven'],
  'Deri': ['Deri', 'Deri (ince)', 'Deri (kalın)', 'Kıllı deri'],
  'Göz': ['Göz', 'Kornea', 'Retina'],
  'Kas': ['Çizgili kas', 'Düz kas', 'Kalp kası'],
  'Bağ ve destek': ['Gevşek bağ dokusu', 'Yağ dokusu', 'Tendon', 'Kemik', 'Hiyalin kıkırdak', 'Elastik kıkırdak', 'Fibröz kıkırdak']
};
