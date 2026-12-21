import { temaKarti } from './tema.js';
import { $, esc, state, onState, toast, KOD_MIN } from './util.js';
import { ready, auth, db, A, F, hesap } from './veri.js';
import { durum, bildirimAc, bildirimKapat, DURUM_METNI } from './bildirim.js';
import { onEvents, etkinlikler, konuFormu, bosKonu } from './takvim.js';
import { konuId, MASA_SAYISI, MASA_KAP } from './uygulamalar.js';
import { okcuKaydi, onAnlaticiDegis } from './anlatici.js';
import { benimGozetmenliklerim, gruplar as gzGruplar, gozetmenFormu, onGozetmenDegis, oturumMetni } from './gozetmen.js';

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const pinOk = p => /^\d{6}$/.test(p);
let mode = 'giris';
// Gizli doğum günü ayrı kayıtta (gizli/<uid>) durur; onu sadece kişinin kendisi görür
let gizliDogum = null, gizliUid = null;
let baglantiHatasi = false, kodSor = false;
const TERCIHLER = [
  ['haftalik', 'Haftalık program', 'Her pazartesi 09:00, haftanın dersleri'],
  ['seminer', 'Haftanın semineri', 'Pazartesi 09:00, konusu belliyse bu haftanın semineri'],
  ['katilim', 'Uygulama katılım sorusu', 'Uygulamadan bir gün önce "katılacak mısın?" ve masan'],
  ['hatirlatma', 'Görev hatırlatmaları', 'Anlatıcılık, okçuluk, seminer, sınav gözetmenliği, laboratuvar ve mutfak']
];
let config = null, configLoaded = false;
let anlaticilar = {}, kisiler = [], unsubK = null, masaDegis = false;
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const tarihGun = iso => { const d = new Date(iso + 'T12:00:00'); return `${iso.split('-').reverse().join('.')} ${GUN[d.getDay()]}`; };

const dogumFields = (g = '', a = '', goster = true) => `
  <div class="row2">
    <div class="field"><label for="dg">Doğum günü</label><select id="dg"><option value="">Gün</option>${Array.from({ length: 31 }, (_, i) => `<option${+g === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></div>
    <div class="field"><label for="da">Ay</label><select id="da"><option value="">Ay</option>${AYLAR.map((m, i) => `<option value="${i + 1}"${+a === i + 1 ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
  </div>
  <div class="cks"><label><input type="checkbox" id="dgos"${goster ? ' checked' : ''}> Doğum günüm takvimde görünsün</label></div>`;

const TANITIM = `<div class="tanitim"><b>HistoApp</b>, histoloji ve embriyoloji asistanlarının kendi aralarında kullandığı, gönüllü olarak geliştirilmiş bir planlama aracıdır (ders takvimi, uygulama masaları, seminer, preparat arşivi). <b>Resmî bir üniversite uygulaması değildir</b> ve hiçbir kurum hesabıyla bağlantılı değildir. Üniversite e-postası ya da başka bir hizmetin şifresini <b>buraya yazma</b>; burada belirlediğin 6 haneli PIN yalnızca bu uygulamada geçerlidir. <a href="gizlilik.html">Gizlilik ve veri kullanımı</a>
  <span lang="en">Unofficial, volunteer-built scheduling tool used by a group of histology residents. It is not a sign-in page for any university, Google or other third-party account and never asks for one. Open source: <a href="https://github.com/HistoApp/HistoApp" rel="noopener">github.com/HistoApp/HistoApp</a></span></div>`;
function renderGuest() {
  const el = $('#v-profil');
  if (!configLoaded) { el.innerHTML = TANITIM + '<p class="note">Yükleniyor…</p>'; return; }
  if (baglantiHatasi) { el.innerHTML = TANITIM + '<div class="banner">Şu an sunucuya ulaşılamıyor, giriş ve kayıt geçici olarak kapalı. Biraz sonra tekrar dene.</div>'; return; }
  const kurulum = !config;
  el.innerHTML = TANITIM + `
    <div class="chips" role="tablist">
      <button class="chip" data-m="giris" aria-pressed="${mode === 'giris'}">Giriş yap</button>
      <button class="chip" data-m="kayit" aria-pressed="${mode === 'kayit'}">Kayıt ol</button>
    </div>
    ${mode === 'giris' ? `
    <form class="card" id="f-giris">
      <h3>Giriş yap</h3>
      <div class="field"><label for="g-ad">Ad soyad</label><input id="g-ad" required autocomplete="username" autocapitalize="words" placeholder="Kayıt olurken yazdığın gibi"></div>
      <div class="field"><label for="g-pin">PIN</label><input id="g-pin" class="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="6" required></div>
      <div class="field${kodSor ? '' : ' hide'}" id="g-kod-alan"><label for="g-kod">Bölüm kodu</label><input id="g-kod" autocomplete="off" autocapitalize="off" placeholder="WhatsApp grubunda paylaşılan kod">
        <p class="note">Yeni sisteme ilk girişin ya da PIN'in sıfırlandı: bölüm kodunu da yaz, yukarıya yazdığın PIN bundan sonraki PIN'in olacak.</p></div>
      <button class="btn" type="submit">Giriş yap</button>
      <p class="err" id="g-err"></p>
      <p class="note">Henüz hesabın yoksa önce "Kayıt ol". PIN'ini unuttuysan bir yöneticiye haber ver; sıfırladıktan sonra bölüm koduyla yeni PIN belirlersin.</p>
    </form>` : `
    <form class="card" id="f-kayit">
      <h3>${kurulum ? 'İlk kurulum' : 'Kayıt ol'}</h3>
      ${kurulum ? '<p class="banner">Uygulamaya ilk kaydolan sensin. Hesabın yönetici olarak açılacak. Aşağıda belirlediğin bölüm kodunu diğer asistanlarla paylaşacaksın.</p>' : ''}
      <div class="field"><label for="k-kod">${kurulum ? `Bölüm kodunu belirle (en az ${KOD_MIN} karakter)` : 'Bölüm kodu'}</label><input id="k-kod" required autocomplete="off" autocapitalize="off" placeholder="${kurulum ? 'histo2027' : 'WhatsApp grubunda paylaşılan kod'}"></div>
      ${kurulum ? '' : `<div class="field"><span class="lbl">Bölümdeki görevin</span><div class="chips" role="radiogroup" style="margin:4px 0 0">
        <label class="chip"><input type="radio" name="k-rol" value="asistan" checked> Asistanım</label>
        <label class="chip"><input type="radio" name="k-rol" value="hoca"> Öğretim üyesiyim</label></div>
        <p class="note" style="margin-top:4px">Öğretim üyeleri programdaki kendi derslerini ve uygulamalarını görür.</p></div>`}
      <div class="field"><label for="k-ad">Ad soyad</label><input id="k-ad" required autocomplete="name" placeholder="Ayşe Kaya"></div>
      <div class="row2">
        <div class="field"><label for="k-pin">6 haneli PIN</label><input id="k-pin" class="pin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="6" required></div>
        <div class="field"><label for="k-pin2">PIN tekrar</label><input id="k-pin2" class="pin" type="password" inputmode="numeric" autocomplete="new-password" maxlength="6" required></div>
      </div>
      ${dogumFields()}
      <button class="btn" type="submit">${kurulum ? 'Kurulumu tamamla' : 'Kayıt ol'}</button>
      <p class="err" id="k-err"></p>
    </form>`}`;
  el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.m; renderGuest(); }));
  if (mode === 'giris') $('#f-giris').addEventListener('submit', giris);
  else $('#f-kayit').addEventListener('submit', kayit);
}

async function giris(e) {
  e.preventDefault();
  const ad = $('#g-ad').value, pin = $('#g-pin').value.trim(), kod = ($('#g-kod')?.value || '').trim(), err = $('#g-err');
  if (!pinOk(pin)) { err.textContent = 'PIN 6 rakamdan oluşmalı.'; return; }
  if (kodSor && !kod) { err.textContent = 'Bölüm kodunu da yaz.'; return; }
  err.textContent = 'Giriş yapılıyor…';
  try {
    await hesap.giris(ad, pin, kodSor ? kod : undefined);
    err.textContent = ''; location.hash = 'takvim'; location.reload();
  } catch (x) {
    if (x?.veri?.kodGerek) {
      kodSor = true; $('#g-kod-alan').classList.remove('hide'); err.textContent = ''; $('#g-kod').focus(); return;
    }
    err.textContent = x?.message || 'Giriş yapılamadı.';
  }
}

async function kayit(e) {
  e.preventDefault();
  const err = $('#k-err'), kod = ($('#k-kod')?.value || '').trim(), ad = $('#k-ad').value.trim().replace(/\s+/g, ' '),
    pin = $('#k-pin').value.trim(), pin2 = $('#k-pin2').value.trim();
  const dg = +$('#dg').value || null, da = +$('#da').value || null, dgos = $('#dgos').checked;
  if (ad.length < 3) { err.textContent = 'Adını ve soyadını yaz.'; return; }
  if (!pinOk(pin)) { err.textContent = 'PIN 6 rakamdan oluşmalı.'; return; }
  if (pin !== pin2) { err.textContent = 'İki PIN aynı değil.'; return; }
  if ((dg && !da) || (!dg && da)) { err.textContent = 'Doğum gününü gün ve ay olarak birlikte seç ya da ikisini de boş bırak.'; return; }
  const kurulum = !config;
  if (kurulum && kod.length < KOD_MIN) { err.textContent = `Bölüm kodu en az ${KOD_MIN} karakter olmalı.`; return; }
  err.textContent = 'Hesap oluşturuluyor…';
  try {
    const hoca = document.querySelector('input[name="k-rol"]:checked')?.value === 'hoca';
    await hesap.kayit({ ad, pin, kod, dogumGun: dg, dogumAy: da, dogumGoster: dgos, ...(hoca ? { hoca: true } : {}) });
    toast(kurulum ? 'Kurulum tamam, yönetici hesabın açıldı' : 'Kaydın alındı, yönetici onayı bekleniyor');
    location.hash = 'profil'; location.reload();
  } catch (x) { console.error(x); err.textContent = x?.message || 'Hesap oluşturulamadı. İnternet bağlantını kontrol edip tekrar dene.'; }
}

// Oturum açık ama kişi kaydı yok (ör. yönetici kaydı sildi)
function renderComplete() {
  $('#v-profil').innerHTML = `<div class="card"><h3>Hesabın bulunamadı</h3>
    <p class="note">Bu hesabın kaydı silinmiş olabilir. Çıkış yapıp yeniden kayıt olabilirsin.</p></div>
    <button class="btn del" id="cikis">Çıkış yap</button>`;
  $('#cikis').addEventListener('click', () => A.signOut(auth).then(() => location.reload()));
}

function masaSecici(p) {
  if (p.masa && !masaDegis) return `<dl class="kv"><dt>Masa</dt><dd>${esc(p.masa)} <button class="linkbtn" data-masadegis style="min-height:0;padding:0 0 0 8px">Değiştir</button></dd></dl>`;
  const ben = state.user.uid;
  return `<div class="field"><label>${p.masa ? 'Yeni masanı seç' : 'Masanı seç'}</label>
    <div class="masasec">${Array.from({ length: MASA_SAYISI }, (_, i) => {
      const n = i + 1, oturan = kisiler.filter(u => u.onayli && u.rol !== 'hoca' && Number(u.masa) === n && u.id !== ben).map(u => u.ad.split(' ')[0]);
      const dolu = oturan.length >= MASA_KAP;
      return `<button class="masa-b${Number(p.masa) === n ? ' sec' : ''}" data-masasec="${n}"${dolu ? ' disabled' : ''}><b>${n}</b><span>${dolu ? 'dolu' : oturan.length ? esc(oturan.join(', ')) : 'boş'}</span></button>`;
    }).join('')}</div>
    ${masaDegis ? '<button class="linkbtn" data-masavazgec>Vazgeç</button>' : ''}</div>`;
}

function gorevlerim(p) {
  const d = new Date(), bugun = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ev = etkinlikler();
  const sem = ev.filter(e => e.k === 'M' && e.uid === state.user.uid && e.date >= bugun).sort((a, b) => a.date.localeCompare(b.date));
  // Anlatıcı ya da okçu olduğun uygulamalar: her konu tek kartta, gün ve saatleri altında
  const ben = state.user.uid, konular = new Map();
  ev.filter(e => e.k === 'U' && e.date >= bugun).sort((a, b) => (a.date + a.t).localeCompare(b.date + b.t)).forEach(e => {
    const k = konuId(e.s, e.topic), rol = anlaticilar[k]?.uid === ben ? 'Anlatıcı' : okcuKaydi(e.s, e.topic)?.uid === ben ? 'Okçu' : '';
    if (!rol) return;
    if (!konular.has(k)) konular.set(k, { s: e.s, topic: e.topic, rol, yer: e.yer, gunler: new Map() });
    const g = konular.get(k).gunler; if (!g.has(e.date)) g.set(e.date, []); g.get(e.date).push(e.t + (e.g ? ' ' + e.g : ''));
  });
  const anl = [...konular.values()];
  const GOSTER = 6;
  return `<div class="card"><h3>Görevlerim</h3>
    ${masaSecici(p)}
    <h4 class="gorev-bas">🎤 Seminer</h4>
    ${sem.length ? sem.map(e => `<div class="li" style="display:block">
      <div class="nm">${esc(tarihGun(e.date))} · ${esc(e.t)}</div>
      <div class="${bosKonu(e.topic) ? 'warn' : ''}">${bosKonu(e.topic) ? 'Konu henüz yazılmadı' : esc(e.topic)}</div>
      ${e.note ? `<div class="note">${esc(e.note)}</div>` : ''}
      <button class="btn sec" style="margin-top:6px" data-konu="${esc(e.id)}">${bosKonu(e.topic) ? 'Konunu yaz' : 'Konunu düzenle'}</button>
    </div>`).join('') : '<p class="note">Yaklaşan seminerin yok.</p>'}
    ${(() => { const gz = benimGozetmenliklerim(); return gz.length ? `<h4 class="gorev-bas">📝 Sınav gözetmenliği</h4>${gz.map(({ a, e }) => { const h = gzGruplar(e.id)[a.grup]?.hoca; return `<div class="li" style="display:block">
      <div class="nm">${esc(tarihGun(e.date))} · ${esc(oturumMetni(e.id))}</div>
      <div>${esc(e.topic)}</div>
      <div class="note">${h ? esc(h) + ' grubu' : `${a.grup + 1}. grup`} <button class="linkbtn" data-gzac="${esc(e.id)}" style="min-height:0;padding:0 0 0 6px">Ayrıntı</button></div>
    </div>`; }).join('')}` : ''; })()}
    <h4 class="gorev-bas">🔬 Uygulamalarda görevin</h4>
    ${anl.length ? anl.slice(0, GOSTER).map(k => `<div class="li" style="display:block">
      <div class="nm">${esc(k.topic)} <span class="pill">${k.rol}</span></div>
      <div class="note" style="margin:2px 0">${esc(k.s)}${k.yer ? ' · ' + esc(k.yer) : ''}</div>
      <div>${[...k.gunler].map(([g, saatler]) => `${esc(tarihGun(g))} · ${saatler.map(esc).join(', ')}`).join('<br>')}</div>
    </div>`).join('') + (anl.length > GOSTER ? `<p class="note">ve ${anl.length - GOSTER} uygulama daha</p>` : '') : '<p class="note">Şu an anlatıcı ya da okçu olduğun uygulama yok.</p>'}
  </div>`;
}

function renderMe() {
  const p = state.profile || {}, el = $('#v-profil');
  if (state.user && gizliUid !== state.user.uid) {
    gizliUid = state.user.uid; gizliDogum = null;
    F.getDoc(F.doc(db, 'gizli', state.user.uid)).then(s => { gizliDogum = s.exists() ? s.data() : null; if (gizliDogum) render(); }).catch(() => { });
  }
  const dGun = p.dogumGun || gizliDogum?.dogumGun || '', dAy = p.dogumAy || gizliDogum?.dogumAy || '';
  el.innerHTML = `
    <div class="card">
      <h3>${esc(p.ad || 'Hesabım')}</h3>
      <p>${p.onayli ? `<span class="pill">${p.rol === 'yonetici' ? 'Yönetici' : p.rol === 'hoca' ? 'Öğretim üyesi' : 'Asistan'}</span>` : '<span class="pill wait">Onay bekliyor</span>'}</p>
      ${p.onayli ? '' : `<p class="note">Bir yönetici kaydını onaylayınca ${p.rol === 'hoca' ? 'derslerinizi görebileceksiniz' : 'uygulamanın tamamı açılacak'}. Onaylanınca bu sayfa kendiliğinden yenilenir.</p>`}
      ${p.onayli && p.rol === 'hoca' ? `<p class="note">Programdaki adınız: <b>${esc(p.hocaAdi || 'henüz eşleştirilmedi')}</b></p>` : ''}
    </div>
    ${state.approved ? gorevlerim(p) : ''}
    ${temaKarti()}
    <div class="card" id="c-bildirim"><h3>Bildirimler</h3>
      <p class="note">Bu telefona bildirim gelmesi için önce bildirimleri aç, sonra hangilerini almak istediğini seç.</p>
      <p id="b-durum"></p>
      <button class="btn" id="b-ac">Bildirimleri aç</button> <button class="btn sec hide" id="b-kapat">Kapat</button>
      ${state.admin ? '<details class="diger" style="margin-top:8px"><summary>Deneme gönder (yönetici)</summary><div class="diger-ic"><button class="btn sec" data-deneme="">Deneme bildirimi</button><button class="btn sec" data-deneme="haftalik">Bu haftanın programı</button><button class="btn sec" data-deneme="seminer">Haftanın semineri</button><button class="btn sec" data-deneme="gunluk">Yarının katılım sorusu</button></div></details>' : ''}
      <div class="tercihler">${(p.rol === 'hoca' ? [['haftalik', 'Haftalık derslerim', 'Her pazartesi 09:00, o hafta programdaki dersleriniz']] : TERCIHLER).map(([k, ad, ac]) => `<label class="tercih"><input type="checkbox" data-tercih="${k}"${(p.bildirimTercih || {})[k] !== false ? ' checked' : ''}><span><b>${ad}</b><small>${ac}</small></span></label>`).join('')}</div>
    </div>
    <form class="card" id="f-dogum"><h3>Doğum günü</h3>${dogumFields(dGun, dAy, p.dogumGoster !== false)}
      <p class="note" style="margin:0 0 8px">Görünmesin dersen doğum günün sadece sende kalır; diğer üyelerin telefonuna hiç gitmez.</p>
      <button class="btn sec" type="submit">Kaydet</button><p class="err" id="d-err"></p></form>
    <form class="card" id="f-pin"><h3>PIN değiştir</h3>
      <div class="field"><label for="p-old">Şu anki PIN</label><input id="p-old" class="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required></div>
      <div class="field"><label for="p-new">Yeni PIN</label><input id="p-new" class="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="new-password" required></div>
      <button class="btn sec" type="submit">PIN'i değiştir</button><p class="err" id="p-err"></p></form>
    <button class="btn del" id="cikis">Çıkış yap</button>
    <details class="card diger" style="margin-top:16px"><summary>Hesabımı sil</summary>
      <form id="f-hsil" class="diger-ic" style="display:block">
        <p class="note">Hesabın ve sana ait bütün kayıtlar (profil, doğum günü, katılım yanıtların, quiz oyunların, bildirim kaydın) kalıcı olarak silinir. Takvimde adının geçtiği görevler (anlatıcılık, seminer) yöneticide kalır.</p>
        <div class="field"><label for="hs-pin">PIN'in</label><input id="hs-pin" class="pin" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" required></div>
        <button class="btn del" type="submit">Hesabımı kalıcı olarak sil</button><p class="err" id="hs-err"></p>
      </form></details>`;
  $('#v-profil').querySelectorAll('[data-gzac]').forEach(b => b.addEventListener('click', () => gozetmenFormu(b.dataset.gzac)));
  $('#v-profil').querySelector('[data-masadegis]')?.addEventListener('click', () => { masaDegis = true; render(); });
  $('#v-profil').querySelector('[data-masavazgec]')?.addEventListener('click', () => { masaDegis = false; render(); });
  $('#v-profil').querySelectorAll('[data-masasec]').forEach(b => b.addEventListener('click', async () => {
    const v = Number(b.dataset.masasec);
    try { await F.updateDoc(F.doc(db, 'users', state.user.uid), { masa: v }); masaDegis = false; toast(`Masa ${v} kaydedildi`); }
    catch (x) { console.error(x); toast('Kaydedilemedi'); }
    render();
  }));
  $('#f-dogum').addEventListener('submit', async e => {
    e.preventDefault();
    const dg = +$('#dg').value || null, da = +$('#da').value || null;
    if ((dg && !da) || (!dg && da)) { $('#d-err').textContent = 'Gün ve ayı birlikte seç.'; return; }
    const goster = $('#dgos').checked, uid = state.user.uid, b = F.writeBatch();
    if (goster || !dg) {
      b.update(F.doc(db, 'users', uid), { dogumGun: dg, dogumAy: da, dogumGoster: goster });
      if (gizliDogum) b.delete(F.doc(db, 'gizli', uid));
    } else {
      b.update(F.doc(db, 'users', uid), { dogumGun: F.deleteField(), dogumAy: F.deleteField(), dogumGoster: false });
      b.set(F.doc(db, 'gizli', uid), { dogumGun: dg, dogumAy: da });
    }
    try { await b.commit(); gizliDogum = goster || !dg ? null : { dogumGun: dg, dogumAy: da }; toast('Kaydedildi'); }
    catch (x) { $('#d-err').textContent = 'Kaydedilemedi.'; }
  });
  $('#f-hsil').addEventListener('submit', async e => {
    e.preventDefault();
    const b = e.target.querySelector('button');
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin? Geri alınamaz'; return; }
    try { await hesap.hesapSil(null, $('#hs-pin').value.trim()); toast('Hesabın silindi'); await A.signOut(auth).catch(() => { }); location.hash = '#profil'; location.reload(); }
    catch (x) { $('#hs-err').textContent = x.message || 'Silinemedi.'; b.dataset.sure = ''; b.textContent = 'Hesabımı kalıcı olarak sil'; }
  });
  $('#f-pin').addEventListener('submit', async e => {
    e.preventDefault();
    const o = $('#p-old').value.trim(), n = $('#p-new').value.trim(), er = $('#p-err');
    if (!pinOk(n)) { er.textContent = 'Yeni PIN 6 rakamdan oluşmalı.'; return; }
    try { await hesap.pinDegistir(o, n); er.textContent = ''; e.target.reset(); toast('PIN değişti'); }
    catch (x) { er.textContent = x?.message || 'PIN değiştirilemedi.'; }
  });
  $('#cikis').addEventListener('click', () => A.signOut(auth).then(() => location.reload()));
  $('#v-profil').querySelectorAll('[data-konu]').forEach(b => b.addEventListener('click', () => konuFormu(etkinlikler().find(x => x.id === b.dataset.konu))));
  const bd = d => {
    $('#b-durum').textContent = DURUM_METNI[d] || '';
    $('#b-ac').classList.toggle('hide', !(d === 'kapali'));
    $('#b-kapat').classList.toggle('hide', d !== 'acik');
  };
  bd(durum());
  $('#b-ac').addEventListener('click', async () => {
    $('#b-durum').textContent = 'Bildirim izni isteniyor…';
    try { bd(await bildirimAc()); if (durum() === 'acik') toast('Bildirimler açıldı'); }
    catch (x) { console.error(x); $('#b-durum').textContent = 'Bildirimler açılamadı. Uygulamayı kapatıp açarak tekrar dene.'; }
  });
  $('#b-kapat').addEventListener('click', async () => { bd(await bildirimKapat()); });
  $('#v-profil').querySelectorAll('[data-deneme]').forEach(b => b.addEventListener('click', async () => {
    try { const j = await hesap.denemeBildirimi(b.dataset.deneme); toast(j.gonderilen ? 'Gönderildi, birkaç saniye içinde gelir' : (j.not === 'uygulama yok' ? 'Yarın uygulama yok' : j.not === 'tatil' ? 'Yarın tatil, katılım sorusu gitmez' : j.not === 'konusu belli seminer yok' ? 'Bu hafta konusu belli seminer yok' : 'Bu hesapta bildirimi açık cihaz yok')); }
    catch (x) { toast(x?.message || 'Gönderilemedi'); }
  }));
  $('#v-profil').querySelectorAll('[data-tercih]').forEach(c => c.addEventListener('change', async () => {
    const t = { ...(state.profile?.bildirimTercih || {}) };
    $('#v-profil').querySelectorAll('[data-tercih]').forEach(x => { t[x.dataset.tercih] = x.checked; });
    try { await F.updateDoc(F.doc(db, 'users', state.user.uid), { bildirimTercih: t }); toast('Kaydedildi'); }
    catch (x) { console.error(x); toast('Kaydedilemedi'); c.checked = !c.checked; }
  }));
}

function render() {
  if (!state.authReady) { $('#v-profil').innerHTML = '<p class="note">Yükleniyor…</p>'; return; }
  if (!state.user) return renderGuest();
  if (!state.profileLoaded || !configLoaded) { $('#v-profil').innerHTML = '<p class="note">Yükleniyor…</p>'; return; }
  state.profile ? renderMe() : renderComplete();
}

export function initHesap() {
  render();
  onEvents(() => { if (state.user && !$('#v-profil').contains(document.activeElement)) render(); });
  onGozetmenDegis(() => { if (state.profile && !$('#v-profil').contains(document.activeElement)) render(); });
  onState(() => { if (!document.activeElement || !$('#v-profil').contains(document.activeElement)) render(); });
  $('#who').addEventListener('click', () => { location.hash = 'profil'; });
  // Telefonda ad yerine baş harf (yuvarlak), geniş ekranda ilk ad
  onState(s => {
    const w = $('#who'), ad = s.user ? (s.profile?.ad?.split(' ')[0] || 'Hesabım') : 'Giriş yap';
    w.innerHTML = s.user ? `<span class="who-ad">${esc(ad)}</span><span class="who-bas" aria-hidden="true">${esc((s.profile?.ad || '?').trim()[0].toLocaleUpperCase('tr'))}</span>` : ad;
    w.classList.toggle('girisli', !!s.user); w.setAttribute('aria-label', s.user ? 'Profil: ' + (s.profile?.ad || '') : 'Giriş yap');
  });
  if (!ready) return;
  onState(st => {
    if (st.approved && !unsubK) {
      const yenile = () => { if (state.profile && !$('#v-profil').contains(document.activeElement)) render(); };
      const u1 = F.onSnapshot(F.collection(db, 'users'), q => { kisiler = q.docs.map(d => ({ id: d.id, ...d.data() })); yenile(); }, () => { });
      unsubK = u1;
    }
    if (!st.approved && unsubK) { unsubK(); unsubK = null; }
  });
  onAnlaticiDegis(() => { if (state.profile && !$('#v-profil').contains(document.activeElement)) render(); });
  F.onSnapshot(F.collection(db, 'anlaticilar'), q => { anlaticilar = {}; q.docs.forEach(d => { anlaticilar[d.id] = d.data(); }); if (state.profile && !$('#v-profil').contains(document.activeElement)) render(); }, () => { });
  F.onSnapshot(F.doc(db, 'config', 'public'), s => { config = s.exists() ? s.data() : null; configLoaded = true; baglantiHatasi = false; render(); }, () => { configLoaded = true; baglantiHatasi = true; render(); });
}
