import { $, $$, setState, state } from './util.js';
import { ready, auth, db, A, F, kopyayiSil } from './veri.js';
import { initTakvim, setLinked, rerenderTakvim, onEvents } from './takvim.js';
import { initArsiv, linkedHtml, onPrepsChange } from './arsiv.js';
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
import { initTahta } from './tahta.js';
import { initSinavlar } from './sinavlar.js';
import { initBugun } from './bugun.js';
import { initTema } from './tema.js';
import { initSinavKagidi } from './sinavkagidi.js';
import { aboneligiTazele } from './bildirim.js';

const VIEWS = ['takvim', 'uygulama', 'arsiv', 'araclar', 'seminer', 'profil', 'yonetim', 'kura', 'kagit', 'quiz', 'lab', 'tahta', 'sinav'];
// Bu ekranlar Araçlar'ın altındadır; alt menüde Araçlar seçili görünür
const ARAC = ['araclar', 'seminer', 'kura', 'kagit', 'quiz', 'lab', 'tahta', 'sinav'];
const TITLES = { takvim: 'HistoApp', uygulama: 'Uygulama masaları', arsiv: 'Preparat arşivi', araclar: 'Araçlar', seminer: 'Seminer sırası', kura: 'Kura', kagit: 'Sınav kâğıdı', quiz: 'Günün preparatı', lab: 'Laboratuvar', tahta: 'Uygulama tahtaları', sinav: 'Sınav arşivi', profil: 'Hesabım', yonetim: 'Yönetim' };
// Giriş yapmamış ya da kaydı henüz onaylanmamış kişi uygulamanın hiçbir bölümünü göremez, sadece giriş ekranını görür
const acik = () => !!(state.user && state.profileLoaded && state.approved);
function route() {
  let v = location.hash.slice(1);
  if (!VIEWS.includes(v) || (v === 'yonetim' && !state.admin)) v = 'takvim';
  const kilit = !acik();
  document.body.classList.toggle('kilit', kilit);
  if (kilit) v = 'profil';
  VIEWS.forEach(x => $('#v-' + x).classList.toggle('hide', x !== v));
  const nv = ARAC.includes(v) ? 'araclar' : v;
  $$('.bnav a').forEach(a => a.dataset.v === nv ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#title').textContent = kilit ? 'HistoApp' : TITLES[v];
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

initTema();
initAnlatici();
initGozetmen(onEvents);
initTakvim();
initArsiv();
initUygulamalar();
setLinked(linkedHtml);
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
initBugun(onEvents);
route();

if (ready) {
  let unsubMe = null;
  A.onAuthStateChanged(auth, user => {
    if (unsubMe) { unsubMe(); unsubMe = null; }
    if (!user) { setState({ authReady: true, user: null, profile: null, profileLoaded: false, approved: false, admin: false }); $('#nav-yonetim').classList.add('hide'); route(); return; }
    setState({ authReady: true, user, profileLoaded: false });
    aboneligiTazele();
    unsubMe = F.onSnapshot(F.doc(db, 'users', user.uid), s => {
      const p = s.exists() ? s.data() : null;
      const approved = !!p?.onayli, admin = approved && p.rol === 'yonetici';
      // Onay bekleyen kişi onaylanınca, üye verilerini okuyabilmesi için sayfa yenilenir
      if (approved && state.profileLoaded && state.profile && !state.approved) { kopyayiSil(); location.reload(); return; }
      setState({ profile: p, profileLoaded: true, approved, admin });
      $('#nav-yonetim').classList.toggle('hide', !admin);
      route();
    }, () => setState({ profile: null, profileLoaded: true, approved: false, admin: false }));
  });
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
