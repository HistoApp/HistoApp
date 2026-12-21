import { $, $$, setState, state } from './util.js';
import { ready, auth, db, A, F, kopyayiSil } from './veri.js';
import { initTakvim, setLinked, haftayiCiz, rerenderTakvim, onEvents } from './takvim.js';
import { initArsiv, linkedHtml, sanalDugme, onPrepsChange } from './arsiv.js';
import { initHesap } from './hesap.js';
import { initYonetim } from './yonetim.js';
import { initUygulamalar } from './uygulamalar.js';
import { initDuyurular } from './duyurular.js';
import { initSeminer } from './seminer.js';
import { initAnlatici } from './anlatici.js';
import { initGozetmen } from './gozetmen.js';
import { initKura } from './kura.js';
import { initAraclar } from './araclar.js';
import { initQuiz } from './quiz.js';
import { initLab } from './lab.js';
import { initTahta, onTahtaDegis } from './tahta.js';
import { initSinavlar } from './sinavlar.js';
import { initHoca } from './hoca.js';
import { initBugun } from './bugun.js';
import { initTema } from './tema.js';
import { initSinavKagidi } from './sinavkagidi.js';
import { aboneligiTazele } from './bildirim.js';

const VIEWS = ['takvim', 'uygulama', 'arsiv', 'araclar', 'seminer', 'profil', 'yonetim', 'kura', 'kagit', 'quiz', 'lab', 'tahta', 'sinav', 'hoca'];
// Bu ekranlar Araçlar'ın altındadır; alt menüde Araçlar seçili görünür
const ARAC = ['araclar', 'seminer', 'kura', 'kagit', 'quiz', 'lab', 'tahta', 'sinav'];
const TITLES = { takvim: 'HistoApp', uygulama: 'Uygulama masaları', arsiv: 'Preparat arşivi', araclar: 'Araçlar', seminer: 'Seminer sırası', kura: 'Kura', kagit: 'Sınav kâğıdı', quiz: 'Günün preparatı', lab: 'Haftalık görevler', tahta: 'Uygulama tahtaları', sinav: 'Sınav arşivi', hoca: 'Derslerim', profil: 'Hesabım', yonetim: 'Yönetim' };
// Giriş yapmamış ya da kaydı henüz onaylanmamış kişi uygulamanın hiçbir bölümünü göremez, sadece giriş ekranını görür
const acik = () => !!(state.user && state.profileLoaded && (state.approved || state.hoca));
// Öğretim üyesi sadece kendi derslerini ve profilini görür
const HOCA_EKRAN = ['hoca', 'profil'];
function route() {
  let v = location.hash.slice(1);
  if (!VIEWS.includes(v) || (v === 'yonetim' && !state.admin) || (v === 'hoca' && !state.hoca && !state.admin)) v = 'takvim';
  if (state.hoca && !HOCA_EKRAN.includes(v)) v = 'hoca';
  const kilit = !acik();
  document.body.classList.toggle('kilit', kilit);
  document.body.classList.toggle('hoca-mod', !kilit && !!state.hoca);
  if (kilit) v = 'profil';
  VIEWS.forEach(x => $('#v-' + x).classList.toggle('hide', x !== v));
  const nv = ARAC.includes(v) ? 'araclar' : v;
  $$('.bnav a').forEach(a => a.dataset.v === nv ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#title').textContent = kilit ? 'HistoApp' : TITLES[v];
  scrollTo(0, 0);
  document.body.classList.remove('kucuk-ust');
}
addEventListener('hashchange', route);

initTema();
initAnlatici();
initGozetmen(onEvents);
initTakvim();
initArsiv();
initUygulamalar();
setLinked(linkedHtml, sanalDugme);
onTahtaDegis(() => haftayiCiz());
onPrepsChange(rerenderTakvim);
initHesap();
initYonetim();
initDuyurular();
initSeminer();
initKura();
initSinavKagidi(onEvents);
initAraclar(onEvents);
initQuiz();
initLab();
initTahta();
initSinavlar();
initHoca(onEvents);
initBugun(onEvents);
route();

if (ready) {
  let unsubMe = null;
  A.onAuthStateChanged(auth, user => {
    if (unsubMe) { unsubMe(); unsubMe = null; }
    if (!user) { setState({ authReady: true, user: null, profile: null, profileLoaded: false, approved: false, admin: false, hoca: false }); $('#nav-yonetim').classList.add('hide'); route(); return; }
    setState({ authReady: true, user, profileLoaded: false });
    aboneligiTazele();
    unsubMe = F.onSnapshot(F.doc(db, 'users', user.uid), s => {
      const p = s.exists() ? s.data() : null;
      const hoca = !!p?.onayli && p.rol === 'hoca', approved = !!p?.onayli && !hoca, admin = approved && p.rol === 'yonetici';
      // Onay bekleyen kişi onaylanınca (ya da rolü değişince), okuyabileceği veriler değiştiği için sayfa yenilenir
      if (state.profileLoaded && state.profile && (approved !== !!state.approved || hoca !== !!state.hoca) && (approved || hoca || state.approved || state.hoca)) { kopyayiSil(); location.reload(); return; }
      setState({ profile: p, profileLoaded: true, approved, admin, hoca });
      $('#nav-yonetim').classList.toggle('hide', !admin);
      route();
    }, () => setState({ profile: null, profileLoaded: true, approved: false, admin: false, hoca: false }));
  });
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });

// Üst başlık aşağı kaydırınca küçülür; yapışkan alt başlıklar (ör. Yönetim sekmeleri) onun altında durur
{
  let son = null;
  const ust = document.querySelector('.top');
  const guncelle = () => {
    const k = scrollY > 40; if (k !== son) { son = k; document.body.classList.toggle('kucuk-ust', k); }
    document.documentElement.style.setProperty('--ust-h', (ust?.offsetHeight || 0) + 'px');
  };
  addEventListener('scroll', guncelle, { passive: true });
  addEventListener('resize', guncelle);
  ust?.addEventListener('transitionend', guncelle);
  guncelle();
}
