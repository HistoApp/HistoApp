// Kim neyi okuyup yazabilir.
// ben = { uid, profil, onayli, hoca, yonetici, kurucu } (onayli hocalar için false) ya da giriş yapılmamışsa null.

const anahtarlar = v => Object.keys(v || {});
const sadece = (v, izinli) => anahtarlar(v).every(k => izinli.includes(k));
const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Değişen alanlar (eklenen, silinen ya da değeri değişen)
export function degisen(once, sonra) {
  const k = new Set([...anahtarlar(once), ...anahtarlar(sonra)]);
  return [...k].filter(x => !ayni(once?.[x], sonra?.[x]));
}
const tamsayi = v => Number.isInteger(v);
const metin = v => typeof v === 'string';
const nesne = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !v.__t;
const sunucuZamani = v => v?.__t === 'ts' && v.sunucu === true;

// Yolu kalıpla eşleştirir: kalip "users/*" gibi; eşleşirse * yerlerini dizi olarak döndürür
function eslesir(yol, kalip) {
  const a = yol.split('/'), b = kalip.split('/');
  if (a.length !== b.length) return null;
  const yakalanan = [];
  for (let i = 0; i < a.length; i++) { if (b[i] === '*') yakalanan.push(a[i]); else if (a[i] !== b[i]) return null; }
  return yakalanan;
}

// Giriş yapan herkesin okuyabildiği/okuyamadığı koleksiyonlar. Tek tek "get" ile okunabilen ama
// listelenemeyen koleksiyonlar (kodlar) eşitlemeye hiç girmez.
export const ESITLEME_DISI = new Set(['kodlar', 'kodlar/kisiler', 'girisler', 'people', 'tokens', 'preps/photos']);

export function okuIzni(ben, yol, veri, tek = false) {
  const g = s => !!ben && ben.onayli;
  const y = () => !!ben && ben.yonetici;
  let m;
  if (yol === 'config/public') return true;
  // Öğretim üyesi: sadece program, anlatıcı/okçu, tahtalar ve özel günler (+ kendi belgesi, aşağıda)
  if (ben?.hoca && ['events/*', 'notices/*', 'anlaticilar/*', 'okcular/*', 'tahtalar/*', 'ozelgunler/*'].some(k => eslesir(yol, k))) return true;
  if (['config/uye', 'config/masalar', 'config/seminer'].includes(yol)) return g();
  if ((m = eslesir(yol, 'kodlar/*'))) return tek;            // tek tek sorulabilir, listelenemez
  if ((m = eslesir(yol, 'kodlar/*/kisiler/*'))) return y();
  if ((m = eslesir(yol, 'girisler/*'))) return tek;
  if ((m = eslesir(yol, 'people/*'))) return y();
  if ((m = eslesir(yol, 'users/*'))) return g() || (!!ben && ben.uid === m[0]);
  // Gizli doğum günü: sadece sahibi görür (yönetici dahil başka kimse eşitlemez)
  if ((m = eslesir(yol, 'gizli/*'))) return !!ben && ben.uid === m[0];
  if ((m = eslesir(yol, 'tokens/*'))) return false;
  if ((m = eslesir(yol, 'degisiklikler/*')) || (m = eslesir(yol, 'yoneticiDuyurulari/*'))) return y();
  for (const k of ['events/*', 'notices/*', 'anlaticilar/*', 'okcular/*', 'gozetmenler/*', 'sinavGruplari/*', 'sinavKagitlari/*',
    'kuralar/*', 'labSorumlu/*', 'mutfakSorumlu/*', 'katilim/*/kisiler/*', 'duyurular/*', 'preps/*', 'preps/*/photos/*', 'ozelgunler/*', 'tahtalar/*']) if (eslesir(yol, k)) return g();
  return false;
}

// once: belgenin şimdiki hali (yoksa null), sonra: yazılacak hali (silinecekse null)
export function yazIzni(ben, yol, once, sonra) {
  if (!ben) return false;
  const onayli = ben.onayli, yonetici = ben.yonetici, kurucu = ben.kurucu;
  const olustur = !once && !!sonra, guncelle = !!once && !!sonra, sil = !!once && !sonra;
  const d = () => degisen(once, sonra);
  let m;

  if (yol === 'config/public') {
    if (olustur) return sonra.kurucu === ben.uid && sadece(sonra, ['kurucu']);
    if (guncelle) return yonetici && sonra.kurucu === once.kurucu;
    return false;
  }
  if (yol === 'config/uye') return yonetici || kurucu;
  if ((m = eslesir(yol, 'kodlar/*'))) return (olustur || sil) && (yonetici || kurucu);
  if ((m = eslesir(yol, 'kodlar/*/kisiler/*'))) return sil && yonetici;
  if ((m = eslesir(yol, 'girisler/*'))) return (guncelle || sil) && yonetici;
  if ((m = eslesir(yol, 'people/*'))) return sil && yonetici;

  if ((m = eslesir(yol, 'gizli/*'))) {
    if (ben.uid !== m[0]) return false;
    if (!sonra) return true;
    return sadece(sonra, ['dogumGun', 'dogumAy']) && tamsayi(sonra.dogumGun) && sonra.dogumGun >= 1 && sonra.dogumGun <= 31
      && tamsayi(sonra.dogumAy) && sonra.dogumAy >= 1 && sonra.dogumAy <= 12;
  }
  if ((m = eslesir(yol, 'users/*'))) {
    const kendi = ben.uid === m[0];
    // Doğum günü gizliyse kullanıcı belgesinde (herkese eşitlenen) gün/ay durmaz
    if (sonra && sonra.dogumGoster === false && ('dogumGun' in sonra || 'dogumAy' in sonra) && !yonetici) return false;
    if (olustur) return kendi
      && sadece(sonra, ['ad', 'rol', 'onayli', 'dogumGun', 'dogumAy', 'dogumGoster', 'masa', 'seminerSira', 'kayit'])
      && ((sonra.onayli === false && ['asistan', 'hoca'].includes(sonra.rol) && sonra.masa == null && sonra.seminerSira == null) || kurucu);
    if (guncelle) {
      if (yonetici) return true;
      const deg = d();
      if (kendi && sadece(Object.fromEntries(deg.map(k => [k, 1])), ['dogumGun', 'dogumAy', 'dogumGoster', 'bildirimTercih'])
        && (!('bildirimTercih' in sonra) || nesne(sonra.bildirimTercih))) return true;
      if (onayli && kendi && deg.every(k => k === 'masa')
        && (sonra.masa == null || (tamsayi(sonra.masa) && sonra.masa >= 1 && sonra.masa <= 8))) return true;
      return false;
    }
    return sil && yonetici;
  }

  if ((m = eslesir(yol, 'events/*'))) {
    if (yonetici) return true;
    return guncelle && onayli && once.k === 'M' && once.uid === ben.uid
      && d().every(k => k === 'topic') && metin(sonra.topic) && sonra.topic.length <= 200;
  }
  if (eslesir(yol, 'notices/*') || ['config/masalar', 'config/seminer'].includes(yol) || eslesir(yol, 'sinavGruplari/*')) return yonetici;
  if (eslesir(yol, 'tokens/*')) return false; // bildirim abonelikleri ayrı tabloda
  // Yönetimin eklediği tatil/özel günler: { date, bitis?, ad, tur: 'tatil' | 'ozel' }
  if (eslesir(yol, 'ozelgunler/*')) {
    if (!yonetici) return false;
    if (!sonra) return true;
    const tarih = v => metin(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);
    return sadece(sonra, ['date', 'bitis', 'ad', 'tur']) && tarih(sonra.date) && (sonra.bitis === undefined || (tarih(sonra.bitis) && sonra.bitis >= sonra.date))
      && metin(sonra.ad) && sonra.ad.trim().length > 0 && sonra.ad.length <= 80 && ['tatil', 'ozel'].includes(sonra.tur);
  }

  // Laboratuvar ve mutfak sorumluları: labSorumlu|mutfakSorumlu/<pazartesi> = { kisiler: [{ ad, uid|null }], not? }
  if ((m = eslesir(yol, 'labSorumlu/*')) || (m = eslesir(yol, 'mutfakSorumlu/*'))) {
    if (!yonetici) return false;
    if (!sonra) return true;
    const pzt = /^\d{4}-\d{2}-\d{2}$/.test(m[0]) && new Date(m[0] + 'T00:00:00Z').getUTCDay() === 1;
    const kisiOk = k => nesne(k) && sadece(k, ['ad', 'uid']) && metin(k.ad) && k.ad.trim().length > 0 && k.ad.length <= 60
      && (k.uid == null || (metin(k.uid) && k.uid.length <= 40));
    return pzt && sadece(sonra, ['kisiler', 'not']) && Array.isArray(sonra.kisiler) && sonra.kisiler.length >= 1 && sonra.kisiler.length <= 4
      && sonra.kisiler.every(kisiOk) && (sonra.not === undefined || (metin(sonra.not) && sonra.not.length <= 120));
  }
  if ((m = eslesir(yol, 'anlaticilar/*')) || (m = eslesir(yol, 'okcular/*'))) {
    if (yonetici) return true;
    if (olustur) return onayli && sadece(sonra, ['s', 'topic', 'ad', 'uid']) && sonra.uid === ben.uid && sonra.ad === ben.profil?.ad;
    if (sil) return onayli && once.uid === ben.uid;
    return false;
  }
  if ((m = eslesir(yol, 'gozetmenler/*'))) {
    if (sil) return onayli && (yonetici || once.uid === ben.uid);
    return onayli && sadece(sonra, ['ev', 'uid', 'grup', 't'])
      && m[0] === sonra.ev + '_' + sonra.uid
      && tamsayi(sonra.grup) && sonra.grup >= 0 && sonra.grup < 10
      && (yonetici || sonra.uid === ben.uid);
  }
  if (eslesir(yol, 'sinavKagitlari/*')) return onayli;
  if ((m = eslesir(yol, 'kuralar/*'))) {
    if (olustur) return onayli && sadece(sonra, ['baslik', 'tur', 'katilimcilar', 'sonuc', 'ceken', 'cekenAd', 't'])
      && sonra.ceken === ben.uid && sunucuZamani(sonra.t) && ['sec', 'sirala', 'dagit'].includes(sonra.tur);
    return sil && yonetici;
  }
  if ((m = eslesir(yol, 'katilim/*/kisiler/*'))) {
    const kim = ben.uid === m[1] || yonetici;
    if (sil) return onayli && kim;
    const ots = sonra.oturumlar;
    return onayli && kim && sadece(sonra, ['durum', 'oturumlar', 'masa', 't']) && (['evet', 'hayir'].includes(sonra.durum) || (sonra.durum === null && ots !== undefined))
      && (ots === undefined || (nesne(ots) && Object.keys(ots).length <= 10 && Object.entries(ots).every(([k, v]) => k.length <= 200 && ['evet', 'hayir'].includes(v))));
  }
  if (eslesir(yol, 'degisiklikler/*')) {
    if (guncelle) return yonetici && d().every(k => ['durum', 'uygulanan'].includes(k)) && (sonra.uygulanan === undefined || tamsayi(sonra.uygulanan, 0, 500));
    return sil && yonetici;
  }
  if (eslesir(yol, 'duyurular/*') || eslesir(yol, 'yoneticiDuyurulari/*')) return false;
  // Uygulama tahtaları: bütün onaylı üyeler ekler, düzenler, siler
  if (eslesir(yol, 'tahtalar/*')) {
    if (!onayli) return false;
    if (!sonra) return true;
    const satirOk = r => nesne(r) && sadece(r, ['no', 'organ', 'yapilar']) && ['no', 'organ'].every(k => r[k] === undefined || (metin(r[k]) && r[k].length <= 60))
      && (r.yapilar === undefined || (metin(r.yapilar) && r.yapilar.length <= 1500));
    const tarihOk = t => metin(t) && /^\d{4}-\d{2}-\d{2}$/.test(t);
    return sadece(sonra, ['baslik', 'konular', 'satirlar', 'tarihler', 'guncelleyen', 't']) && metin(sonra.baslik)
      && (sonra.tarihler === undefined || (Array.isArray(sonra.tarihler) && sonra.tarihler.length <= 60 && sonra.tarihler.every(tarihOk))) && sonra.baslik.trim().length > 0 && sonra.baslik.length <= 80
      && Array.isArray(sonra.konular) && sonra.konular.length <= 20 && sonra.konular.every(k => metin(k) && k.length <= 200)
      && Array.isArray(sonra.satirlar) && sonra.satirlar.length >= 1 && sonra.satirlar.length <= 40 && sonra.satirlar.every(satirOk)
      && (sonra.guncelleyen === undefined || (metin(sonra.guncelleyen) && sonra.guncelleyen.length <= 80));
  }
  if (eslesir(yol, 'preps/*')) {
    if (sil) return onayli;
    return onayli && metin(sonra.organ) && sonra.organ.length > 0;
  }
  if (eslesir(yol, 'preps/*/photos/*')) {
    if (olustur) return onayli && metin(sonra.data) && sonra.data.length < 1000000;
    return sil && onayli;
  }
  return false;
}
