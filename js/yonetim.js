import { $, esc, state, onState, toast, listeKimligi, KOD_MIN, sheet, closeSheet } from './util.js';
import { ready, db, F, hesap } from './veri.js';
import { onEvents, ozelGunler, onOzelGun, gunNotu, etkinlikler } from './takvim.js';
import { aralik as ozelAralik, diniTanimli, isaret as gunIsareti } from './ozelgunler.js';
import { konuId, MASA_SAYISI, MASA_KAP } from './uygulamalar.js';
import { zorlaMi } from './seminer.js';
import { hocaAdlari, adiEslestir } from './hocaortak.js';
import { listeyiCoz, eslestirListe, kisiBul } from './anlaticiliste.js';
import { docxMetni } from './docxoku.js';
import { oneriler, islem } from './programuygula.js';
import { gozetmenliSinav, eksikSayisi, gozetmenFormu, onGozetmenDegis, kanonik, oturumMetni } from './gozetmen.js';

const trAd = a => String(a || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const DTUR = { yeni: 'Yeni program eklendi', guncel: 'Güncellenmiş program yüklendi', icerik: 'Dosyanın içeriği değişti', kaldirildi: 'Program sayfadan kaldırıldı' };
let users = [], unsub = null, eventCount = null;
let aboneler = null; // uid → [{ cihaz, servis, t }]; null: henüz yüklenmedi

// Kullanıcı ajanından kısa cihaz adı: "iPhone · Safari", "Android · Chrome"…
function cihazAdi(a) {
  const ua = a.cihaz || '';
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const tr = /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /EdgA?\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [os, tr].filter(Boolean).join(' · ') || a.servis || 'cihaz';
}
function bildirimRozeti(uid) {
  if (aboneler === null) return '';
  const l = aboneler[uid] || [];
  if (!l.length) return '<span class="pill" title="Bu kişi hiçbir cihazda bildirimleri açmamış" style="color:var(--d2)">🔕 Bildirim kapalı</span>';
  return `<span class="pill" title="${esc(l.map(cihazAdi).join(', '))}">🔔 ${esc(l.map(cihazAdi).join(', '))}</span>`;
}
// Sonucu kalıcı bir bilgi kutusunda gösterir (toast kısa kalır)
function alertBox(m) { const d = document.createElement('div'); d.className = 'card'; d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:84px;z-index:50;max-width:520px;margin:0 auto;white-space:pre-line;box-shadow:0 6px 24px rgba(0,0,0,.25)'; d.innerHTML = `<p style="margin:0 0 10px">${esc(m)}</p><button class="btn sec">Tamam</button>`; d.querySelector('button').onclick = () => d.remove(); document.body.appendChild(d); }
async function aboneleriYukle(yeniden) {
  try { aboneler = (await hesap.bildirimDurumu()).aboneler || {}; } catch (e) { console.error(e); aboneler = null; }
  yeniden();
}
let sinavlar = [], uyeKid = undefined, sinavG = new Set(), anl = {}, okc = {}, konular = [], seminerler = [], degisiklik = [], eskileriGoster = false;

const bugunISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const gunEkle = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const trTarih = iso => iso.split('-').reverse().join('.');
const SEKMELER = [['yap', 'Yapılacak'], ['kisi', 'Kişiler'], ['uyg', 'Uygulama'], ['prog', 'Program']];
let sekme = 'yap', gecmisAnl = false, gecmisSem = false;
const otoEslesen = new Set();
// Kullanıcı bir alana yazı yazarken ekranı yeniden çizme
const yaziyor = () => !!document.activeElement?.matches?.('#v-yonetim input, #v-yonetim textarea') || !!document.querySelector('#c-duyuru[open] textarea')?.value;

const kisiSecici = (tip, secili, bos, ek = '') => `<select data-oto="${tip}" ${ek} style="width:auto;max-width:15em"><option value="">${bos}</option>${users.filter(u => u.onayli && u.rol !== 'hoca').sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(u => `<option value="${esc(u.id)}"${u.id === secili ? ' selected' : ''}>${esc(u.ad)}</option>`).join('')}</select>`;

const anlSatir = k => `<div class="li" data-k="${esc(k.id)}" data-s="${esc(k.s)}" data-topic="${esc(k.topic)}">
  <span style="flex:1 1 16em"><span class="nm">${esc(k.topic)}</span><br><span class="note">${esc(k.s)} · ${esc(trTarih(k.sonraki || k.son))}${k.who ? ' · öğretim üyesi: ' + esc(k.who) : ''}</span></span>
  <span style="display:flex;gap:6px;flex-wrap:wrap"><label class="mini">Anlatıcı ${kisiSecici('anl', (anl[k.id] || {}).uid, 'Belirlenmedi')}</label><label class="mini">Okçu ${kisiSecici('okc', (okc[k.id] || {}).uid, 'Belirlenmedi')}</label></span></div>`;

const semSatir = e => `<div class="li" data-sem="${esc(e.id)}">
  <span style="flex:1 1 16em"><span class="nm">${esc(trTarih(e.date))} · ${esc(e.who || '')}</span><br><span class="note">${esc(e.topic || 'Konu henüz yazılmadı')}</span></span>
  ${kisiSecici('sem', e.uid, 'Eşleştirilmedi')}</div>`;

const kodFormu = (baslik, aciklama, dugme) => `<form class="card f-kod" style="max-width:none"><h3>${baslik}</h3>
      <p class="note">${aciklama}</p>
      <div class="field"><label>Bölüm kodu (en az ${KOD_MIN} karakter; harf ve rakam karışık olsun)</label><input class="y-kod" required autocomplete="off" autocapitalize="off"></div>
      <button class="btn" type="submit">${dugme}</button></form>`;

function yapilacaklar() {
  const bugun = bugunISO(), sinir = gunEkle(bugun, 21);
  const wait = users.filter(u => !u.onayli);
  const yeniDeg = degisiklik.filter(d => d.durum !== 'bakildi');
  const anlEksik = konular.filter(k => k.sonraki && k.sonraki <= sinir && !(anl[k.id] || {}).uid);
  const semEksik = seminerler.filter(e => e.date >= bugun && !e.uid);
  const semCak = seminerler.filter(e => e.date >= bugun && !zorlaMi(e.date) && (sinavG.has(e.date) || gunNotu(e.date).some(x => x.tur === 'tatil')));
  // Önümüzdeki 60 günde tatile denk gelen dersler (fakülte programı tatili hesaba katmamış olabilir)
  const tatilDers = [...new Set(etkinlikler().filter(e => e.k !== 'M' && e.date >= bugun && e.date <= gunEkle(bugun, 60) && gunNotu(e.date).some(x => x.tur === 'tatil')).map(e => e.date))].sort();
  const yil = Number(gunEkle(bugun, 120).slice(0, 4)), diniEksik = !diniTanimli(yil);
  const gzEksik = sinavlar.filter(e => kanonik(e.id) === e.id && e.date >= bugun && e.date <= sinir && eksikSayisi(e.id) > 0);
  const say = {}; users.filter(u => u.onayli && u.rol !== 'hoca' && u.masa).forEach(u => { say[u.masa] = (say[u.masa] || 0) + 1; });
  const tasan = Object.entries(say).filter(([m, n]) => n > MASA_KAP).map(([m]) => m);
  const masasiz = users.filter(u => u.onayli && u.rol !== 'hoca' && !u.masa);
  const parcalar = [];
  if (uyeKid === null) parcalar.push(kodFormu('🔒 Bölüm kodunu belirle', 'Yeni kayıtlar için bölüm kodunu bir kez gir: şu anki kodu yazabilir ya da yeni bir kod belirleyebilirsin. Yeni kod belirlersen WhatsApp grubunda paylaş. Kayıtlı kişilerin girişi bundan etkilenmez.', 'Kaydet'));
  if (wait.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Onay bekleyenler</h3><div class="list">${wait.map(u => `<div class="li"><span class="nm">${esc(u.ad)}${u.rol === 'hoca' ? ' <span class="pill">Öğretim üyesi</span>' : ''}</span><span><button class="btn" data-onay="${esc(u.id)}">Onayla</button> <button class="btn del" data-sil="${esc(u.id)}">Reddet</button></span></div>`).join('')}</div></div>`);
  if (yeniDeg.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Program değişikliği</h3><p>Fakülte programında ${yeniDeg.length} değişiklik bulundu.</p><button class="btn" data-git="prog">Değişikliklere bak</button></div>`);
  if (anlEksik.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Anlatıcısı olmayan uygulamalar</h3><p class="note">Önümüzdeki 3 hafta. Seçtiğin anda kaydedilir.</p><div class="list">${anlEksik.map(anlSatir).join('')}</div></div>`);
  if (gzEksik.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Gözetmeni eksik sınavlar</h3><p class="note">Önümüzdeki 3 hafta.</p><div class="list">${gzEksik.map(e => `<div class="li"><span><span class="nm">${esc(trTarih(e.date))} · ${esc(e.s)}</span><br><span class="note">${esc(oturumMetni(e.id))} · ${eksikSayisi(e.id)} gözetmen eksik</span></span><button class="btn sec" data-gzac="${esc(e.id)}">Gözetmenler</button></div>`).join('')}</div></div>`);
  if (tatilDers.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Tatile denk gelen dersler</h3><p>${tatilDers.map(g => `<b>${esc(trTarih(g))}</b> (${esc(gunNotu(g).filter(x => x.tur === 'tatil').map(x => x.ad).join(', '))})`).join(', ')} günü programda ders görünüyor. Fakülte programını kontrol et; ders kaydırıldıysa takvimde düzelt.</p></div>`);
  if (diniEksik) parcalar.push(`<div class="card" style="max-width:none"><h3>${yil} dini bayram tarihleri eksik</h3><p class="note">Ramazan ve Kurban Bayramı tarihleri her yıl değişir; ${yil} için uygulamada tanımlı değil. Diyanet takvimi açıklanınca js/ozelgunler.js dosyasına eklenmeli (ya da o günleri aşağıdan Program → Tatiller ve özel günler'e "Tatil" olarak ekle).</p></div>`);
  if (semCak.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Seminer çakışması</h3><p>${semCak.map(e => esc(trTarih(e.date)) + ' · ' + esc(e.who || '')).join(', ')} günü histoloji sınavı ya da tatil var.</p><a class="btn" href="#seminer">Seminer sırasını aç</a></div>`);
  if (semEksik.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Eşleşmemiş seminerler</h3><p class="note">Sunan kişiyi seç; kendi konusunu yazabilsin ve hatırlatma alsın.</p><div class="list">${semEksik.map(semSatir).join('')}</div></div>`);
  if (tasan.length || masasiz.length) parcalar.push(`<div class="card" style="max-width:none"><h3>Masalar</h3>${tasan.length ? `<p>2'den fazla kişi olan masa: <b>${tasan.join(', ')}</b></p>` : ''}${masasiz.length ? `<p>Masasını henüz seçmemiş: ${masasiz.map(u => esc(u.ad)).join(', ')}</p>` : ''}<button class="btn sec" data-git="kisi">Kişilere git</button></div>`);
  return { html: parcalar.join('') || '<div class="card" style="max-width:none"><h3>Her şey yolunda ✓</h3><p class="note">Bekleyen onay, program değişikliği, anlatıcısız uygulama ya da eşleşmemiş seminer yok.</p></div>', sayi: (uyeKid === null ? 1 : 0) + wait.length + yeniDeg.length + anlEksik.length + semEksik.length + semCak.length + tatilDers.length + (diniEksik ? 1 : 0) + gzEksik.length + tasan.length + masasiz.length };
}

function duyuruKarti() {
  return `<details class="card" style="max-width:none" id="c-duyuru"><summary><b>📣 Herkese duyuru gönder</b></summary>
    <p class="note">Onaylı herkese bildirim olarak gider ve uygulamadaki 🔔 kutusunda kalır. Yeni özellik, değişiklik ya da önemli haber için.</p>
    <form class="f-duyuru" style="display:grid;gap:8px">
      <label>Başlık<input name="title" maxlength="80" required placeholder="✨ HistoApp'te yenilikler"></label>
      <label>Metin<textarea name="body" maxlength="600" rows="6" placeholder="Kısa ve net; her satır bir madde olabilir."></textarea></label>
      <button class="btn">Herkese gönder</button>
    </form></details>`;
}

function kisilerHtml() {
  const ok = users.filter(u => u.onayli && u.rol !== 'hoca').sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  return duyuruKarti() + `<div class="card" style="max-width:none"><h3>Kişiler</h3>
    <p class="note">Herkes masasını Profil'den kendisi seçer; gerekirse buradan değiştirebilirsin. PIN'ini unutan kişi için Diğer → "PIN'i sıfırla"; kişi bir sonraki girişte bölüm koduyla yeni PIN belirler.</p>
    <p class="note">🔔 kişinin bildirimleri açtığı cihazları gösterir. "🔕 Bildirim kapalı" olan kişi uygulamayı açıp Profil → Bildirimler'den açmalı; iPhone'da önce Paylaş → "Ana Ekrana Ekle" ile eklenmiş olmalı.</p>
    <div class="list">${ok.map(u => `<div class="li" data-u="${esc(u.id)}">
      <span class="nm" style="flex:1 1 10em">${esc(u.ad)} ${u.rol === 'yonetici' ? '<span class="pill">Yönetici</span>' : ''} ${bildirimRozeti(u.id)}</span>
      <span style="display:flex;gap:8px;align-items:center">
        <select data-oto="masa" aria-label="Masa" style="width:auto"><option value="">Masa yok</option>${Array.from({ length: MASA_SAYISI }, (_, i) => `<option value="${i + 1}"${Number(u.masa) === i + 1 ? ' selected' : ''}>Masa ${i + 1}</option>`).join('')}</select>
        ${u.id === state.user.uid ? '' : `<details class="diger"><summary>Diğer</summary><div class="diger-ic">
          <button class="btn sec" data-rol="${u.rol === 'yonetici' ? 'asistan' : 'yonetici'}">${u.rol === 'yonetici' ? 'Yöneticilikten al' : 'Yönetici yap'}</button>
          ${u.rol === 'yonetici' ? '' : '<button class="btn sec" data-rol="hoca">Öğretim üyesi yap</button>'}
          <button class="btn sec" data-pinsifirla="${esc(u.id)}">PIN'i sıfırla</button>
          <button class="btn sec" data-kisidene="${esc(u.id)}">🔔 Deneme bildirimi gönder</button>
          <button class="btn del" data-sil="${esc(u.id)}">Kaydı sil</button></div></details>`}
      </span></div>`).join('') || '<p class="note">Henüz onaylı kişi yok.</p>'}</div></div>
    ${hocalarHtml()}
    ${kodFormu('Bölüm kodu', 'Yeni kayıt için gereken kod. Değiştirirsen yeni kodu WhatsApp grubunda paylaş. Kayıtlı kişilerin girişi bundan etkilenmez.', 'Kodu değiştir')}`;
}

// Öğretim üyeleri: hesabı programdaki adla eşleştir (Derslerim ekranı bu adla dolar)
function hocalarHtml() {
  const hocalar = users.filter(u => u.onayli && u.rol === 'hoca').sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  const adlar = hocaAdlari(etkinlikler());
  return `<div class="card" style="max-width:none"><h3>Öğretim üyeleri</h3>
    <p class="note">Öğretim üyeleri kendi hesaplarıyla girer ve sadece programdaki kendi derslerini (anlatıcı, okçu ve tahta ile) görür; asistanlara ait listelere, katılıma ve arşive erişemez. Her pazartesi o haftaki derslerini bildirim olarak alırlar. <a href="#hoca">Ekranı önizle</a></p>
    <div class="list">${hocalar.map(u => `<div class="li" data-u="${esc(u.id)}">
      <span class="nm" style="flex:1 1 10em">${esc(u.ad)} ${u.hocaAdi ? '' : '<span class="pill wait">Programla eşleşmedi</span>'} ${bildirimRozeti(u.id)}</span>
      <span style="display:flex;gap:8px;align-items:center">
        <select data-oto="hocaAdi" aria-label="Programdaki adı" style="width:auto;max-width:15em"><option value="">Programdaki adı…</option>${[...new Set([...adlar, ...(u.hocaAdi ? [u.hocaAdi] : [])])].map(a => `<option${a === u.hocaAdi ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>
        <details class="diger"><summary>Diğer</summary><div class="diger-ic">
          <button class="btn sec" data-hocadene="${esc(u.id)}">📚 Bu haftanın mesajını bana gönder</button>
          <button class="btn sec" data-rol="asistan">Asistan yap</button>
          <button class="btn sec" data-pinsifirla="${esc(u.id)}">PIN'i sıfırla</button>
          <button class="btn del" data-sil="${esc(u.id)}">Kaydı sil</button></div></details>
      </span></div>`).join('') || '<p class="note">Henüz öğretim üyesi hesabı yok. Kayıt ekranında "Öğretim üyesiyim" seçeneğiyle kaydolabilirler.</p>'}</div></div>`;
}

function uygulamalarHtml() {
  const liste = konular.filter(k => gecmisAnl || k.sonraki);
  return `<div class="card" style="max-width:none"><h3>Anlatıcılar ve okçular</h3>
    <p class="note">Her uygulama konusunu anlatacak asistanı ve mikroskopta okla gösterecek okçuyu seç; seçtiğin anda kaydedilir. İkisi de takvimde ve Masalar ekranında görünür, bir gün önce bildirim alır.</p>
    <button class="btn sec" data-anlliste style="margin-bottom:8px">📥 Ders dağılımından ekle</button>
    <div class="list">${liste.map(anlSatir).join('') || '<p class="note">Yaklaşan uygulama yok.</p>'}</div>
    <button class="linkbtn" data-gecmis="anl">${gecmisAnl ? 'Geçmiş uygulamaları gizle' : 'Geçmiş uygulamaları da göster'}</button></div>`;
}

// Önümüzdeki bir yılın tatil ve özel günleri; yönetimin eklediklerinin yanında Sil düğmesi var
function ozelGunKarti() {
  const bugun = bugunISO(), liste = ozelAralik(bugun, gunEkle(bugun, 365), ozelGunler());
  // Bayramın günleri tek satırda: "Ramazan Bayramı · 09.03.2027 – 11.03.2027"
  const ogeler = [], goruldu = new Set();
  for (const x of liste) {
    const k = x.resmi ? x.gun + x.ad : 'oz-' + x.id; if (goruldu.has(k)) continue; goruldu.add(k);
    if (!x.resmi) { ogeler.push({ ...x, ilk: x.date, son: x.bitis || x.date }); continue; }
    const kok = x.ad.replace(/ \d+\. gün$/, ''), onceki = ogeler[ogeler.length - 1];
    if (kok !== x.ad && onceki?.resmi && onceki.kok === kok && gunEkle(onceki.son, 1) === x.gun) { onceki.son = x.gun; continue; }
    ogeler.push({ ...x, ad: kok, kok, ilk: x.gun, son: x.gun });
  }
  const satir = [];
  for (const x of ogeler) {
    const tarih = trTarih(x.ilk) + (x.son !== x.ilk ? ' – ' + trTarih(x.son) : '');
    satir.push(`<div class="li"><span><span class="nm">${gunIsareti(x)} ${esc(x.ad)}</span><br><span class="note">${esc(tarih)} · ${x.tur === 'tatil' ? 'tatil' : x.tur === 'yarim' ? 'öğleden sonra tatil' : 'özel gün'}${x.resmi ? ' · resmi' : ''}</span></span>${x.resmi ? '' : `<button class="btn del" data-ozsil="${esc(x.id)}">Sil</button>`}</div>`);
  }
  return `<div class="card" style="max-width:none" id="c-ozelgun"><h3>Tatiller ve özel günler</h3>
    <p class="note">Resmi tatiller kendiliğinden gelir. Yarıyıl tatili, kongre, fakülte etkinliği gibi günleri buradan ekle. "Tatil" olan günlerde katılım sorusu gitmez, seminer o Salıyı atlar; "Özel gün" sadece takvimde görünür.</p>
    <form class="f-ozelgun" style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(9em,1fr));align-items:end;margin:8px 0 12px">
      <label>Başlangıç<input type="date" name="date" required></label>
      <label>Bitiş (isteğe bağlı)<input type="date" name="bitis"></label>
      <label style="grid-column:span 2">Ad<input name="ad" maxlength="80" required placeholder="Yarıyıl tatili, kongre…"></label>
      <label>Tür<select name="tur"><option value="tatil">Tatil (ders yok)</option><option value="ozel">Özel gün</option></select></label>
      <button class="btn">Ekle</button>
    </form>
    <div class="list">${satir.join('') || '<p class="note">Önümüzdeki bir yılda tatil ya da özel gün yok.</p>'}</div></div>`;
}

// Değişikliğin takvime önerileri: işaretlenenler "Takvime uygula" ile yazılır
const OTUR = { T: 'Teorik', U: 'Uygulama', S: 'Sınav' };
const kisaGun = g => { const [y, m, d] = g.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' }); };
function uygulaHtml(d) {
  if (!etkinlikler().length) return '';
  const l = oneriler(d, etkinlikler()); if (!l.length) return '';
  const satir = (o, i) => {
    const is = islem(o), b = o.yeni || o.eski;
    const baslik = `${OTUR[b.k] || ''}${b.grup ? ' (' + esc(b.grup) + ' grubu)' : ''} · ${esc(o.olay?.topic || b.konu || '')}`;
    const ne = o.tur === 'tasi' ? `${esc(kisaGun(o.eski.date))} ${esc(o.eski.t)} → <b>${esc(kisaGun(o.yeni.date))} ${esc(o.yeni.t)}</b>`
      : o.tur === 'yeni' ? `<b>Yeni:</b> ${esc(kisaGun(b.date))} ${esc(b.t)}–${esc(b.e)}` : `<b>Kaldırılacak:</b> ${esc(kisaGun(b.date))} ${esc(b.t)}`;
    const durum = o.uygulandi ? '<span class="pill">takvimde zaten böyle</span>' : !is ? '<span class="pill wait">takvimde bulunamadı</span>' : '';
    return `<label class="uyg-satir"><input type="checkbox" data-uyg="${esc(d.id)}" data-i="${i}" ${is && !o.uygulandi && o.tur !== 'kaldir' ? 'checked' : ''} ${is && !o.uygulandi ? '' : 'disabled'}>
      <span>${ne}<br><span class="note">${baslik}</span> ${durum}</span></label>`;
  };
  const yapilacak = l.filter(o => !o.uygulandi && islem(o)).length;
  return `<div class="uyg-kutu"><div class="note" style="margin-bottom:4px">Takvim için öneri:</div>${l.map(satir).join('')}
    ${yapilacak ? `<button class="btn" style="margin-top:6px" data-uygula="${esc(d.id)}">Takvime uygula</button>` : ''}</div>`;
}
async function uygula(id) {
  const d = degisiklik.find(x => x.id === id); if (!d) return;
  const l = oneriler(d, etkinlikler());
  const secili = [...document.querySelectorAll(`[data-uyg="${CSS.escape(id)}"]:checked`)].map(c => l[Number(c.dataset.i)]).map(islem).filter(Boolean);
  if (!secili.length) { toast('İşaretli değişiklik yok'); return; }
  if (secili.some(x => x.t === 'delete') && !confirm('İşaretli dersler takvimden silinecek. Devam edilsin mi?')) return;
  try {
    const b = F.writeBatch();
    for (const x of secili) {
      if (x.t === 'update') b.update(F.doc(db, 'events', x.id), x.veri);
      else if (x.t === 'delete') b.delete(F.doc(db, 'events', x.id));
      else b.set(F.doc(F.collection(db, 'events')), x.veri);
    }
    b.update(F.doc(db, 'degisiklikler', id), { durum: 'bakildi', uygulanan: secili.length });
    await b.commit(); toast(`${secili.length} değişiklik takvime uygulandı`);
  } catch (x) { console.error(x); toast('Uygulanamadı'); }
}

function programHtml() {
  const bugun = bugunISO();
  const degListe = degisiklik.filter(d => eskileriGoster || d.durum !== 'bakildi');
  const semListe = seminerler.filter(e => gecmisSem || e.date >= bugun);
  return `<div class="card" style="max-width:none" id="c-degisiklik"><h3>Program değişiklikleri</h3>
      <p class="note">Fakülte sayfaları her hafta içi öğlen kontrol edilir. Önerilenleri kontrol edip "Takvime uygula" de; öneri yoksa takvimde elle düzeltip "Baktım" de. Satır karşılaştırması PDF'ten okunur; emin değilsen PDF'i aç.</p>
      ${degListe.length ? `<div class="list">${degListe.map(d => `<div class="li" style="display:block">
        <div><span class="nm">${esc(d.sayfa)} – ${esc(d.etiket)}</span> ${d.durum === 'bakildi' ? '<span class="pill">bakıldı</span>' : '<span class="pill wait">yeni</span>'}</div>
        <div class="note">${esc(DTUR[d.tur] || d.tur)}${d.t?.toDate ? ' · ' + d.t.toDate().toLocaleDateString('tr-TR') : ''} · ${/^https:\/\//.test(d.url || '') ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">PDF'i aç</a>` : ''}</div>
        ${(d.cikan || []).map(x => `<div class="fark eksi">− ${esc(x)}</div>`).join('')}
        ${(d.eklenen || []).map(x => `<div class="fark arti">+ ${esc(x)}</div>`).join('')}
        ${d.tur !== 'kaldirildi' && !(d.cikan || []).length && !(d.eklenen || []).length ? '<div class="note">Histoloji satırlarında fark bulunamadı; değişiklik başka dersleri ilgilendiriyor olabilir.</div>' : ''}
        ${!d.uygulanan ? uygulaHtml(d) : ''}
        ${d.durum !== 'bakildi' ? `<button class="btn sec" style="margin-top:6px" data-bak="${esc(d.id)}">Baktım</button>` : d.uygulanan ? `<div class="note">✅ ${d.uygulanan} değişiklik takvime uygulandı</div>` : ''}
      </div>`).join('')}</div>` : '<p class="note">Bekleyen değişiklik yok.</p>'}
      <button class="linkbtn" data-eski>${eskileriGoster ? 'Bakılanları gizle' : 'Bakılanları da göster'}</button></div>
    <div class="card" style="max-width:none"><h3>Seminerler</h3>
      <p class="note">Sunan kişiyi uygulamadaki hesabıyla eşleştir; seçtiğin anda kaydedilir. Adı kayıtla birebir aynı olanlar kendiliğinden eşleşir.</p>
      <div class="list">${semListe.map(semSatir).join('') || '<p class="note">Yaklaşan seminer yok.</p>'}</div>
      <a class="btn sec" href="#seminer" style="margin-top:8px">Seminer sırasını aç (kaydır, yer değiştir, ekle)</a>
      <button class="linkbtn" data-gecmis="sem">${gecmisSem ? 'Geçmiş seminerleri gizle' : 'Geçmiş seminerleri de göster'}</button></div>
    ${ozelGunKarti()}
    <div class="card" style="max-width:none"><h3>Uygulama sınavı kâğıtları</h3><p class="note">Soru, puan, cevap ve mikroskoba konacak preparatlar; öğrenci kâğıdı ve cevap anahtarı Word olarak iner.</p><a class="btn sec" href="#kagit">Sınav kâğıtlarını aç</a></div>
    <details class="card" style="max-width:none"><summary><b>Ders programını yükle</b> <span class="note">· veritabanında ${eventCount ?? '…'} ders</span></summary>
      <p class="note"><b>Yeni dersleri ekle:</b> Uygulamayla gelen programda olup takvimde olmayan dersleri ekler; elle yaptığın düzeltmelere dokunmaz.<br><b>Tümünü değiştir:</b> Takvimi silip baştan yazar; sadece yeni öğretim yılı başında kullan.</p>
      <div class="acts"><button class="btn" id="y-ekle">Yeni dersleri ekle</button><button class="btn del" id="y-import">Tümünü değiştir</button></div>
      <p class="err" id="y-msg"></p></details>`;
}

function render() {
  const el = $('#v-yonetim');
  if (!state.admin) { el.innerHTML = '<div class="banner">Bu bölüm sadece yöneticiler içindir.</div>'; return; }
  const acik = [...el.querySelectorAll('details[open]')].map(d => d.closest('[data-u]')?.dataset.u || d.querySelector('summary')?.textContent);
  const y = yapilacaklar();
  const icerik = { yap: () => y.html, kisi: kisilerHtml, uyg: uygulamalarHtml, prog: programHtml }[sekme]();
  el.innerHTML = `<div class="chips ysekme" role="tablist">${SEKMELER.map(([k, ad]) => `<button class="chip" role="tab" data-sekme="${k}" aria-pressed="${k === sekme}">${ad}${k === 'yap' && y.sayi ? ` <span class="rozet-ic">${y.sayi}</span>` : ''}</button>`).join('')}</div>${icerik}`;
  el.querySelectorAll('details').forEach(d => { if (acik.includes(d.closest('[data-u]')?.dataset.u || d.querySelector('summary')?.textContent)) d.open = true; });
}

function otoEslestir() {
  if (!users.length) return;
  seminerler.filter(e => !e.uid && !otoEslesen.has(e.id)).forEach(e => {
    const u = users.find(x => x.onayli && x.rol !== 'hoca' && trAd(x.ad) === trAd(e.who));
    if (!u) return;
    otoEslesen.add(e.id);
    F.updateDoc(F.doc(db, 'events', e.id), { uid: u.id }).catch(x => console.error(x));
  });
  // Ders dağılımından yalnızca adıyla gelen anlatıcı, uygulamaya kaydolunca hesabına bağlanır
  const uyeler = users.filter(x => x.onayli && x.rol !== 'hoca');
  Object.entries(anl).filter(([id, a]) => !a.uid && a.ad && !otoEslesen.has('anl-' + id)).forEach(([id, a]) => {
    const uid = kisiBul(a.ad, uyeler); if (!uid) return;
    otoEslesen.add('anl-' + id);
    F.updateDoc(F.doc(db, 'anlaticilar', id), { uid, ad: uyeler.find(u => u.id === uid).ad }).catch(x => console.error(x));
  });
}

async function onChange(e) {
  const s = e.target.closest('select[data-oto]'); if (!s) return;
  const v = s.value, tip = s.dataset.oto;
  try {
    if (tip === 'hocaAdi') await F.updateDoc(F.doc(db, 'users', s.closest('[data-u]').dataset.u), { hocaAdi: v || F.deleteField() });
    else if (tip === 'masa') await F.updateDoc(F.doc(db, 'users', s.closest('[data-u]').dataset.u), { masa: v ? Number(v) : null });
    else if (tip === 'sem') await F.updateDoc(F.doc(db, 'events', s.closest('[data-sem]').dataset.sem), { uid: v || F.deleteField() });
    else if (tip === 'anl' || tip === 'okc') {
      const row = s.closest('[data-k]'), kol = tip === 'anl' ? 'anlaticilar' : 'okcular';
      if (!v) await F.deleteDoc(F.doc(db, kol, row.dataset.k));
      else await F.setDoc(F.doc(db, kol, row.dataset.k), { s: row.dataset.s, topic: row.dataset.topic, ad: users.find(u => u.id === v)?.ad || '', uid: v });
    }
    toast('Kaydedildi');
  } catch (x) { console.error(x); toast('Kaydedilemedi'); }
}

// Ders dağılımı (Word ya da yapıştırılan tablo) → anlatıcılar. Önce önizleme, sonra seçilenler kaydedilir.
let anlOnizleme = [];
function anlListeFormu() {
  sheet(`<div class="sh"><div><div class="date">Anlatıcılar</div><h3>Ders dağılımından ekle</h3></div><button class="x" type="button" aria-label="Kapat">×</button></div>
  <p class="note">Ders dağılımı Word dosyasını seç ya da tabloyu kopyalayıp yapıştır (Dersin adı · Tarih · Sorumlu asistan; "Dönem 1/2" başlıklarıyla). Her ders, programdaki uygulamaya tarihine göre bağlanır.</p>
  <label class="btn sec" style="display:inline-flex;margin-bottom:8px">📄 Word dosyası seç<input type="file" id="al-dosya" accept=".docx" hidden></label>
  <textarea id="al-metin" rows="5" placeholder="Dönem 2&#10;Kas Doku Histolojisi	06.10.2026-07.10.2026	Mert"></textarea>
  <div class="acts"><button class="btn" type="button" data-alonizle>Önizle</button></div>
  <div id="al-sonuc"></div>`);
  $('#al-dosya').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { $('#al-metin').value = await docxMetni(f); anlOnizle(); } catch (x) { console.error(x); toast('Word dosyası okunamadı'); }
  });
  $('#ov').addEventListener('click', e => {
    if (e.target.closest('[data-alonizle]')) anlOnizle();
    if (e.target.closest('[data-alkaydet]')) anlKaydet();
  });
}
function anlOnizle() {
  anlOnizleme = eslestirListe(listeyiCoz($('#al-metin').value), etkinlikler(), users.filter(u => u.onayli && u.rol !== 'hoca'));
  if (!anlOnizleme.length) { $('#al-sonuc').innerHTML = '<p class="warn">Listede tarihli ders bulunamadı.</p>'; return; }
  $('#al-sonuc').innerHTML = `<div class="list">${anlOnizleme.map((x, i) => {
    const mevcut = x.topic ? anl[konuId(x.s, x.topic)] : null, ayni = mevcut && (mevcut.uid ? mevcut.uid === x.uid : mevcut.ad === x.ad);
    return `<label class="li" style="display:flex;gap:10px;align-items:flex-start">
      <input type="checkbox" data-ali="${i}" ${x.topic && x.ad && !ayni ? 'checked' : ''} ${x.topic && x.ad ? '' : 'disabled'} style="width:auto;min-height:0;margin-top:4px">
      <span style="flex:1;min-width:0"><b>${esc(x.ad || '—')}</b>${x.ad && !x.uid ? ' <span class="pill wait">hesabı yok</span>' : ''}
        <span class="note" style="display:block;margin:2px 0 0">${x.topic ? `${esc(x.s)} · ${esc(x.topic)}` : `<span class="warn" style="display:inline">Programda bulunamadı: ${esc(x.ders)}</span>`}</span>
        ${mevcut ? `<span class="note" style="display:block;margin:0">${ayni ? 'Zaten kayıtlı' : 'Şu an: ' + esc(mevcut.ad || '—') + ' (değişecek)'}</span>` : ''}</span></label>`;
  }).join('')}</div>
  <p class="note">"Hesabı yok" olanlar yalnızca adıyla yazılır; uygulamaya kaydolup eşleşince bildirim alırlar.</p>
  <div class="acts"><button class="btn" type="button" data-alkaydet>Seçilenleri kaydet</button></div>`;
}
async function anlKaydet() {
  const secili = [...document.querySelectorAll('[data-ali]:checked')].map(c => anlOnizleme[Number(c.dataset.ali)]);
  if (!secili.length) { toast('Seçili satır yok'); return; }
  try {
    const b = F.writeBatch();
    for (const x of secili) b.set(F.doc(db, 'anlaticilar', konuId(x.s, x.topic)), { s: x.s, topic: x.topic, ad: x.kisi || x.ad, ...(x.uid ? { uid: x.uid } : {}) });
    await b.commit(); closeSheet(); toast(`${secili.length} anlatıcı kaydedildi`);
  } catch (x) { console.error(x); toast('Kaydedilemedi'); }
}

async function onClick(e) {
  const b = e.target.closest('button'); if (!b || !$('#v-yonetim').contains(b)) return;
  try {
    if (b.dataset.gzac) { gozetmenFormu(b.dataset.gzac); return; }
    if (b.hasAttribute('data-anlliste')) { anlListeFormu(); return; }
    if (b.dataset.sekme) { sekme = b.dataset.sekme; render(); window.scrollTo(0, 0); }
    else if (b.dataset.git) { sekme = b.dataset.git; render(); window.scrollTo(0, 0); }
    else if (b.dataset.gecmis) { if (b.dataset.gecmis === 'anl') gecmisAnl = !gecmisAnl; else gecmisSem = !gecmisSem; render(); }
    else if (b.dataset.onay) {
      const u = users.find(x => x.id === b.dataset.onay);
      const hocaAdi = u?.rol === 'hoca' ? adiEslestir(u.ad, hocaAdlari(etkinlikler())) : '';
      await F.updateDoc(F.doc(db, 'users', b.dataset.onay), { onayli: true, ...(hocaAdi ? { hocaAdi } : {}) });
      toast(u?.rol === 'hoca' ? (hocaAdi ? `Onaylandı · programda "${hocaAdi}" ile eşleşti` : 'Onaylandı · Kişiler → Öğretim üyeleri\'nden programdaki adını seç') : 'Onaylandı');
    } else if (b.dataset.sil) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; return; }
      const u = users.find(x => x.id === b.dataset.sil);
      await hesap.hesapSil(b.dataset.sil); toast('Kayıt ve ona ait bütün veriler silindi');
    } else if (b.dataset.kisidene) {
      b.disabled = true;
      try {
        const { sonuclar } = await hesap.kisiyeDeneme(b.dataset.kisidene);
        const ad = users.find(u => u.id === b.dataset.kisidene)?.ad || 'Kişi';
        if (!sonuclar.length) alertBox(`${ad} hiçbir cihazda bildirimleri açmamış. Uygulamayı açıp Profil → Bildirimler'den açması gerekiyor.`);
        else alertBox(`${ad}:\n` + sonuclar.map(s => `• ${cihazAdi(s)}: ${s.sonuc === 'tamam' ? 'gönderildi ✓' : s.sonuc === 'gecersiz' ? 'bu cihazın kaydı artık geçersiz (silindi; bildirimi yeniden açmalı)' : `hata (${s.durum}${s.aciklama ? ': ' + s.aciklama : ''})`}`).join('\n'));
        aboneleriYukle(() => render());
      } finally { b.disabled = false; }
    } else if (b.dataset.pinsifirla) {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; return; }
      await hesap.pinSifirla(b.dataset.pinsifirla); b.dataset.sure = ''; b.textContent = "PIN'i sıfırla";
      toast('PIN sıfırlandı. Kişi bir sonraki girişte bölüm koduyla yeni PIN belirleyecek.');
    } else if (b.dataset.hocadene) {
      b.disabled = true;
      try { const r = await hesap.hocaDeneme(b.dataset.hocadene); toast(r.not || (r.gonderilen ? 'Gönderildi' : 'Bu cihazda bildirim açık değil')); } finally { b.disabled = false; }
    } else if (b.dataset.rol) {
      const uid = b.closest('[data-u]').dataset.u, u = users.find(x => x.id === uid);
      const ek = b.dataset.rol === 'hoca' && !u?.hocaAdi ? adiEslestir(u?.ad, hocaAdlari(etkinlikler())) : '';
      await F.updateDoc(F.doc(db, 'users', uid), { rol: b.dataset.rol, ...(ek ? { hocaAdi: ek } : {}), ...(b.dataset.rol === 'hoca' ? { masa: null } : {}) }); toast('Kaydedildi');
    } else if (b.dataset.ozsil) {
      if (!confirm('Bu günü silmek istiyor musun?')) return;
      await F.deleteDoc(F.doc(db, 'ozelgunler', b.dataset.ozsil)); toast('Silindi');
    } else if (b.dataset.uygula) {
      b.disabled = true; try { await uygula(b.dataset.uygula); } finally { b.disabled = false; }
    } else if (b.dataset.bak) {
      await F.updateDoc(F.doc(db, 'degisiklikler', b.dataset.bak), { durum: 'bakildi' });
    } else if ('eski' in b.dataset) { eskileriGoster = !eskileriGoster; render();
    } else if (b.id === 'y-import') await importProgram();
    else if (b.id === 'y-ekle') await eksikleriEkle();
  } catch (x) { console.error(x); toast('İşlem yapılamadı'); }
}

const anahtar = e => ['date', 't', 's', 'k', 'topic', 'g'].map(k => e[k] ?? '').join('|');
async function eksikleriEkle() {
  const msg = $('#y-msg'), btn = $('#y-ekle');
  btn.disabled = true; msg.textContent = 'Karşılaştırılıyor…';
  try {
    const j = await (await fetch('data/events.json', { cache: 'no-store' })).json();
    const mevcut = (await F.getDocs(F.collection(db, 'events'))).docs.map(d => ({ ref: d.ref, k: anahtar(d.data()) }));
    const var_ = new Set(mevcut.map(x => x.k)), kaldir = new Set(j.kaldir || []);
    const ops = [];
    (j.events || []).filter(e => !var_.has(anahtar(e))).forEach(e => ops.push(['set', F.doc(F.collection(db, 'events')), e]));
    mevcut.filter(x => kaldir.has(x.k)).forEach(x => ops.push(['del', x.ref]));
    const eklenen = ops.filter(o => o[0] === 'set').length, silinen = ops.length - eklenen;
    // Notlar (tarihi belli olmayan uygulamalar vb.) her zaman dosyadakiyle değiştirilir
    (await F.getDocs(F.collection(db, 'notices'))).forEach(d => ops.push(['del', d.ref]));
    (j.notices || []).forEach(n => ops.push(['set', F.doc(F.collection(db, 'notices')), n]));
    for (let i = 0; i < ops.length; i += 400) {
      const b = F.writeBatch(db);
      ops.slice(i, i + 400).forEach(([t, r, d]) => t === 'del' ? b.delete(r) : b.set(r, d));
      await b.commit();
    }
    msg.textContent = eklenen || silinen ? `${eklenen} ders eklendi${silinen ? `, ${silinen} ders silindi` : ''}.` : 'Takvim zaten güncel.';
  } catch (x) { console.error(x); msg.textContent = 'Yüklenemedi.'; }
  btn.disabled = false;
}

async function importProgram() {
  const msg = $('#y-msg'), btn = $('#y-import');
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = 'Takvim silinip baştan yazılacak. Emin misin?'; return; }
  btn.disabled = true; msg.textContent = 'Yükleniyor…';
  const j = await (await fetch('data/events.json', { cache: 'no-store' })).json();
  const ops = [];
  // Seminerler dosyada tutulmaz (isimler herkese açık dosyada durmasın); silinmezler
  (await F.getDocs(F.collection(db, 'events'))).forEach(d => { if (d.data().k !== 'M') ops.push(['del', d.ref]); });
  (await F.getDocs(F.collection(db, 'notices'))).forEach(d => ops.push(['del', d.ref]));
  (j.events || []).forEach(ev => ops.push(['set', F.doc(F.collection(db, 'events')), ev]));
  (j.notices || []).forEach(n => ops.push(['set', F.doc(F.collection(db, 'notices')), n]));
  for (let i = 0; i < ops.length; i += 400) {
    const b = F.writeBatch(db);
    ops.slice(i, i + 400).forEach(([t, r, d]) => t === 'del' ? b.delete(r) : b.set(r, d));
    await b.commit();
  }
  msg.textContent = `${(j.events || []).length} ders ve ${(j.notices || []).length} not yüklendi.`;
  btn.disabled = false; btn.dataset.sure = ''; btn.textContent = 'Tümünü değiştir';
}

// Bölüm kodu: kodun özetinden türetilen bir belge (kodlar/{kimlik}). Kayıt olan kişi bu belgenin varlığıyla kodu doğrular.
async function koduDegistir(kod) {
  const yeni = await listeKimligi(kod), eski = uyeKid; // uyeKid aşağıdaki yazımla değişir, eskisini sakla
  if (yeni === eski) return;
  await F.setDoc(F.doc(db, 'kodlar', yeni), { t: F.serverTimestamp() });
  await F.setDoc(F.doc(db, 'config', 'uye'), { kid: yeni });
  if (eski) await F.deleteDoc(F.doc(db, 'kodlar', eski));
  await F.updateDoc(F.doc(db, 'config', 'public'), { kodHash: F.deleteField() }).catch(() => { });
}

export function initYonetim() {
  onEvents(ev => {
    const bugun = bugunISO(), m = new Map();
    ev.filter(e => e.k === 'U').sort((a, b) => a.date.localeCompare(b.date)).forEach(e => {
      const id = konuId(e.s, e.topic);
      if (!m.has(id)) m.set(id, { id, s: e.s, topic: e.topic, who: e.who, son: e.date, sonraki: null });
      const k = m.get(id); k.son = e.date;
      if (!k.sonraki && e.date >= bugun) k.sonraki = e.date;
    });
    const yeni = [...m.values()].sort((a, b) => (a.sonraki || a.son).localeCompare(b.sonraki || b.son));
    sinavG = new Set(ev.filter(e => e.k === 'S').map(e => e.date));
    sinavlar = ev.filter(e => gozetmenliSinav(e) && e.id).sort((a, b) => (a.date + a.t).localeCompare(b.date + b.t));
    const sem = ev.filter(e => e.k === 'M' && e.id).sort((a, b) => a.date.localeCompare(b.date));
    const degisti = JSON.stringify(yeni) !== JSON.stringify(konular) || JSON.stringify(sem.map(e => [e.id, e.uid, e.topic, e.who])) !== JSON.stringify(seminerler.map(e => [e.id, e.uid, e.topic, e.who]));
    konular = yeni; seminerler = sem;
    if (state.admin) otoEslestir();
    if (degisti && !yaziyor()) render();
  });
  $('#v-yonetim').addEventListener('click', onClick);
  onOzelGun(() => { if (!yaziyor()) render(); });
  onGozetmenDegis(() => { if (!yaziyor()) render(); });
  $('#v-yonetim').addEventListener('change', onChange);
  $('#v-yonetim').addEventListener('submit', async e => {
    if (e.target.classList.contains('f-duyuru')) {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target)), title = String(v.title || '').trim(), body = String(v.body || '').trim();
      if (!title) return;
      const kac = users.filter(u => u.onayli && u.rol !== 'hoca').length;
      if (!confirm(`Bu duyuru ${kac} kişiye bildirim olarak gidecek:\n\n${title}\n${body}\n\nGönderilsin mi?`)) return;
      const btn = e.target.querySelector('button'); btn.disabled = true;
      try {
        const j = await hesap.herkeseDuyuru(title, body);
        e.target.reset();
        alertBox(`Duyuru gönderildi: ${j.kisi} kişiden ${j.ulasan} kişiye bildirim ulaştı (${j.cihaz} cihaz).${j.ulasan < j.kisi ? ' Diğerleri bildirimleri açmamış; duyuruyu uygulamadaki 🔔 kutusunda görecekler.' : ''}`);
      } catch (x) { console.error(x); toast(x.message || 'Gönderilemedi'); }
      btn.disabled = false;
      return;
    }
    if (e.target.classList.contains('f-ozelgun')) {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target)), ad = String(v.ad || '').trim();
      if (!v.date || !ad) return;
      if (v.bitis && v.bitis < v.date) { toast('Bitiş tarihi başlangıçtan önce olamaz'); return; }
      const kayit = { date: v.date, ad, tur: v.tur === 'ozel' ? 'ozel' : 'tatil', ...(v.bitis && v.bitis !== v.date ? { bitis: v.bitis } : {}) };
      try { await F.addDoc(F.collection(db, 'ozelgunler'), kayit); e.target.reset(); toast('Eklendi'); }
      catch (x) { console.error(x); toast('Eklenemedi'); }
      return;
    }
    if (!e.target.classList.contains('f-kod')) return; e.preventDefault();
    const k = e.target.querySelector('.y-kod').value.trim();
    if (k.length < KOD_MIN) { toast(`Kod en az ${KOD_MIN} karakter olmalı`); return; }
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try { await koduDegistir(k); e.target.reset(); toast('Bölüm kodu kaydedildi'); }
    catch (x) { console.error(x); toast('Kod değiştirilemedi'); }
    btn.disabled = false;
  });
  if (!ready) return;
  const yeniden = () => { if (!yaziyor()) render(); };
  onState(s => {
    if (s.admin && !unsub) {
      unsub = F.onSnapshot(F.collection(db, 'users'), q => { users = q.docs.map(d => ({ id: d.id, ...d.data() })); otoEslestir(); yeniden(); });
      aboneleriYukle(yeniden);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.admin) aboneleriYukle(yeniden); });
      F.onSnapshot(F.collection(db, 'events'), q => { eventCount = q.size; yeniden(); });
      F.onSnapshot(F.query(F.collection(db, 'degisiklikler'), F.orderBy('t', 'desc'), F.limit(60)), q => { degisiklik = q.docs.map(d => ({ id: d.id, ...d.data() })); yeniden(); }, () => { });
      F.onSnapshot(F.doc(db, 'config', 'uye'), q => {
        uyeKid = q.exists() ? q.data().kid : null; yeniden();
      }, () => { uyeKid = null; yeniden(); });
      F.onSnapshot(F.collection(db, 'anlaticilar'), q => { anl = {}; q.docs.forEach(d => { anl[d.id] = d.data(); }); yeniden(); }, () => { });
      F.onSnapshot(F.collection(db, 'okcular'), q => { okc = {}; q.docs.forEach(d => { okc[d.id] = d.data(); }); yeniden(); }, () => { });
    }
    if (!s.admin && unsub) { unsub(); unsub = null; }
    yeniden();
  });
}
