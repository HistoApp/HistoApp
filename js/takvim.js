import { $, $$, esc, state, onState, sheet, closeSheet, toast } from './util.js';
import { gozetmenKarti, gozetmenFormu, onGozetmenDegis, atananlar, gruplar } from './gozetmen.js';
const gruplarToplam = id => gruplar(id).reduce((t, g) => t + g.kap, 0);
import { sinavKagidiAc } from './sinavkagidi.js';
import { rolSatirlari, anlaticiTikla, onAnlaticiDegis, anlaticiKaydi, okcuKaydi } from './anlatici.js';
import { konuId } from './util.js';
import { ready, db, F } from './veri.js';
import { gunBilgisi, isaret } from './ozelgunler.js';

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUN = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'];
const KIND = { T: 'Teorik', U: 'Uygulama', S: 'Sınav', M: 'Seminer' };
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addD(x, -((x.getDay() + 6) % 7)); };

const now = new Date(), todayIso = iso(now);
const saatSimdi = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
// Ders bitti mi / şu an mı sürüyor (bugünkü derslerde saat, önceki günlerde tarih belirler)
export const gectiMi = e => e.date < iso(new Date()) || (e.date === iso(new Date()) && !!e.e && e.e <= saatSimdi());
export const surUyorMu = e => e.date === iso(new Date()) && !!e.t && e.t <= saatSimdi() && (!e.e || saatSimdi() < e.e);
// Aylık takvim açık mı (telefonda varsayılan kapalı: yalnızca seçili haftanın şeridi görünür)
let ayAcik = innerWidth >= 900;
try { const x = localStorage.getItem('hp-ay-acik'); if (x !== null) ayAcik = x === '1'; } catch (e) { }
let thisWeek = monday(now); if (now.getDay() === 6 || now.getDay() === 0) thisWeek = addD(thisWeek, 7);
let wk = thisWeek, mon = new Date(wk.getFullYear(), wk.getMonth(), 1);
let EV = [], NO = [], OZ = [], loaded = false;
// Bir günün resmi tatil / özel gün bilgileri (yönetimin eklediği günler dahil)
export const gunNotu = tarih => gunBilgisi(tarih, OZ);
export const ozelGunler = () => OZ;
const ozSubs = new Set();
export const onOzelGun = fn => { ozSubs.add(fn); fn(OZ); };
const gunEtiketi = x => `<span class="gnot gnot-${x.tur}">${isaret(x)} ${esc(x.tur === 'yarim' ? x.ad + ' · öğleden sonra tatil' : x.ad)}</span>`;
let f = 'all';
try { f = localStorage.getItem('hp-filter') || 'all'; } catch (e) { }

let linkedFn = () => '', sanalFn = () => '';
let anlaticiFn = () => '';
export const setAnlatici = fn => { anlaticiFn = fn; render(); };
let fromDb = false;
const duzenle = () => ready && fromDb && state.admin;
const evSubs = new Set();
export const onEvents = fn => { evSubs.add(fn); if (loaded) fn(EV); };
const emit = () => { if (loaded) evSubs.forEach(fn => fn(EV)); };
export const setLinked = (fn, sanal) => { linkedFn = fn; if (sanal) sanalFn = sanal; render(); };
// Sadece hafta listesini yeniden çizer (olay yaymaz; tahta değişince döngü olmasın)
export const haftayiCiz = () => { if ($('#mgrid')) renderWeek(); };

// "Benim görevlerim": anlattığım uygulamalar, gözetmen olduğum sınavlar, sunduğum seminer
const benim = e => {
  const ben = state.user?.uid; if (!ben) return false;
  if (e.k === 'U') return anlaticiKaydi(e.s, e.topic)?.uid === ben || okcuKaydi(e.s, e.topic)?.uid === ben;
  if (e.k === 'S') return !!e.id && atananlar(e.id).some(a => a.uid === ben);
  if (e.k === 'M') return e.uid === ben;
  return false;
};
export const filtredeMi = e => show(e);
const acik = new Set();
const acKey = e => e.id || [e.date, e.t, e.s, e.g, e.topic].join('|');
const show = e => f === 'ben' ? (state.approved ? benim(e) : true) : f === 'all' || (f === 'u' ? e.k === 'U' : f === 'dis' ? e.c === 'dis' : e.s === (f === 'd1' ? 'Tıp D1' : 'Tıp D2'));
const kcls = e => e.k === 'M' ? 'kM' : e.k === 'S' ? 'kS' : e.c === 'dis' ? (e.k === 'U' ? 'kDU' : 'kD') : 'k' + e.k;
// Hafta başlığı tek satır: yıl yalnızca bu yıl değilse yazılır
const fmtR = (a, b) => { const y = b.getFullYear() === now.getFullYear() ? '' : ' ' + b.getFullYear(); return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${AY[a.getMonth()]}${y}` : `${a.getDate()} ${AY[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${AY[b.getMonth()].slice(0, 3)}${y}`; };

function renderMonth() {
  $('#mtitle').textContent = AY[mon.getMonth()] + ' ' + mon.getFullYear();
  $('.mcal').classList.toggle('serit', !ayAcik);
  const tog = $('#aytog'); if (tog) { tog.setAttribute('aria-pressed', ayAcik); tog.setAttribute('aria-label', ayAcik ? 'Aylık takvimi kapat' : 'Aylık takvimi aç'); }
  const start = ayAcik ? monday(mon) : wk, wkIso = iso(wk);
  let h = '<div class="mrow mdow">' + ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map(x => `<span>${x}</span>`).join('') + '</div>';
  for (let r = 0; r < (ayAcik ? 6 : 1); r++) {
    const ws = addD(start, r * 7); if (r > 0 && ws.getMonth() !== mon.getMonth() && ws > mon) break;
    h += `<div class="mrow${iso(ws) === wkIso ? ' sel' : ''}">`;
    for (let c = 0; c < 7; c++) {
      const d = addD(ws, c), di = iso(d), evs = EV.filter(e => e.date === di && show(e));
      const kinds = [...new Set(evs.map(kcls))], gn = gunNotu(di);
      const gc = gn.some(x => x.tur === 'tatil') ? ' tatil' : gn.some(x => x.tur === 'yarim') ? ' yarim' : gn.length ? ' ozel' : '';
      h += `<button class="mday${ayAcik && d.getMonth() !== mon.getMonth() ? ' out' : ''}${di === todayIso ? ' tdy' : ''}${gc}" data-day="${di}" title="${esc(gn.map(x => x.ad).join(', '))}" aria-label="${d.getDate()} ${AY[d.getMonth()]}, ${evs.length} ders${gn.length ? ', ' + esc(gn.map(x => x.ad).join(', ')) : ''}"><span>${d.getDate()}</span><span class="dots">${kinds.map(k => `<i class="${k}"></i>`).join('')}</span></button>`;
    }
    h += '</div>';
  }
  $('#mgrid').innerHTML = h;
}

function renderWeek() {
  const end = addD(wk, 4);
  $('#wtitle').textContent = fmtR(wk, end);
  const diff = Math.round((wk - thisWeek) / 6048e5);
  $('#wsub').textContent = diff === 0 ? 'Bu hafta' : diff === 1 ? 'Gelecek hafta' : diff === -1 ? 'Geçen hafta' : diff > 0 ? diff + ' hafta sonra' : (-diff) + ' hafta önce';
  $('#today').classList.toggle('hide', diff === 0);
  const days = GUN.map((g, i) => { const d = addD(wk, i), di = iso(d); return { g, d, di, ev: EV.filter(e => e.date === di).sort((a, b) => (a.t || '').localeCompare(b.t || '')) }; });
  const all = days.flatMap(d => d.ev).filter(show);
  const say = k => all.filter(e => e.k === k).length;
  $('#stats').innerHTML = [['T', 'teorik'], ['U', 'uygulama'], ['S', 'sınav'], ['M', 'seminer']].filter(([k]) => say(k) || k === 'T' || k === 'U').map(([k, a]) => `<span><b>${say(k)}</b>${a}</span>`).join('');
  const nos = NO.filter(n => n.week === iso(wk) && f !== 'ben' && (f === 'all' || (f === 'u' ? n.k === 'U' : f === 'dis' ? false : n.s === (f === 'd1' ? 'Tıp D1' : 'Tıp D2'))));
  $('#notices').innerHTML = nos.map(n => `<div class="notice ${n.k === 'S' ? 'kS' : 'kU'}"><b>${esc(n.s)}:</b> ${esc(n.text)}</div>`).join('');
  if (!loaded) return;
  const seen = new Set(), seenS = new Set();
  $('#week').innerHTML = days.map(d => {
    const ev = d.ev.filter(show), today = d.di === todayIso, nU = d.ev.filter(e => e.k === 'U').length;
    const gn = gunNotu(d.di), tatil = gn.some(x => x.tur === 'tatil');
    return `<div class="day${today ? ' is-today' : ''}">
      <div class="dh"><h2>${d.g}</h2><span class="date">${d.d.getDate()} ${AY[d.d.getMonth()]}</span>${today ? '<span class="tag">Bugün</span>' : ''}${nU >= 4 ? '<span class="tag" style="background:var(--d1)">Yoğun gün</span>' : ''}${duzenle() ? `<button class="linkbtn" data-ekle="${d.di}" style="margin-left:auto">+ Ders</button>` : ''}</div>
      ${gn.length ? `<div class="gnotlar">${gn.map(gunEtiketi).join('')}</div>` : ''}
      ${tatil && d.ev.length ? '<div class="warn">⚠️ Bu gün tatil ama programda ders görünüyor; fakülte programını kontrol et.</div>' : ''}
      ${ev.length ? ev.map(e => {
        // Arşivdeki preparatlar uygulama konusuna bağlanır; bir haftada her konu için bir kez gösterilir
        const lk = e.k === 'U' && fromDb ? konuId(e.s, e.topic) : null, first = lk && !seen.has(lk); if (lk) seen.add(lk);
        const sk = e.k === 'U' ? konuId(e.s, e.topic) : null, sFirst = sk && !seenS.has(sk); if (sk) seenS.add(sk);
        const simdi = surUyorMu(e), gecti = !simdi && gectiMi(e), ak = acKey(e);
        // Preparatlar ve Düzenle karta dokununca açılır
        const ek = (e.k === 'S' && fromDb ? gozetmenKarti(e) : '') + (first ? linkedFn(lk) : '') + (duzenle() && e.id ? `<button class="linkbtn" data-duzenle="${esc(e.id)}">Düzenle</button>` : '');
        const eskiAnl = e.k === 'U' && !anlaticiKaydi(e.s, e.topic)?.ad ? anlaticiFn(e) : '';
        return `<div class="ev ${kcls(e)}${gecti ? ' gecti' : ''}${simdi ? ' simdi' : ''}${ek ? ' acilir' : ''}${ek && acik.has(ak) ? ' acik' : ''}" data-ac="${esc(ak)}">
        <div class="time">${esc(e.t)}${e.e ? `<small>${esc(e.e)}</small>` : ''}</div>
        <div>
          <div class="meta"><span class="c">${esc(e.s)}</span>${e.k === 'M' && e.s === 'Seminer' ? '' : `<span class="kind">${KIND[e.k] || ''}</span>`}${e.g ? `<span class="grp">${esc(e.g)}${String(e.g).length === 1 ? ' grubu' : ''}</span>` : ''}${simdi ? '<span class="simdi-r">Şimdi</span>' : ''}</div>
          <div class="topic">${esc(e.topic)}</div>
          ${e.who || e.yer || e.note ? `<div class="who">${[e.who, e.yer, e.note].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
          ${eskiAnl ? `<div class="who">Anlatıcı: <b>${esc(eskiAnl)}</b></div>` : ''}
          ${e.k === 'U' ? rolSatirlari(e) : ''}
          ${e.k === 'S' && fromDb && gozetmenKarti(e) ? `<div class="who ev-ozet">Gözetmen ${atananlar(e.id).length}/${gruplarToplam(e.id)}${atananlar(e.id).some(a => a.uid === state.user?.uid) ? ' · sen de varsın' : ''}</div>` : ''}
          ${e.prep ? `<div class="prep">${esc(e.prep)}</div>` : ''}
          ${e.warn ? `<div class="warn">${esc(e.warn)}</div>` : ''}
          ${sFirst ? sanalFn(sk, e) : ''}
          ${ek ? `<div class="ev-ek">${ek}</div><span class="ev-ok" aria-hidden="true"></span>` : ''}
          ${!state.admin && fromDb && e.k === 'M' && e.id && e.uid && e.uid === state.user?.uid ? `<button class="linkbtn" data-konu="${esc(e.id)}">${bosKonu(e.topic) ? 'Konunu yaz' : 'Konunu düzenle'}</button>` : ''}
        </div></div>`;
      }).join('') : `<p class="empty">${d.ev.length ? (f === 'ben' ? 'Bu gün görevin yok.' : 'Bu filtrede ders yok.') : tatil ? 'Tatil, ders yok.' : 'Histoloji dersi yok.'}</p>`}
    </div>`;
  }).join('');
}

function render() { emit(); if (!$('#mgrid')) return; renderMonth(); renderWeek(); $$('.chip[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f)); const cb = $('#chip-ben'); if (cb) cb.classList.toggle('hide', !(ready && state.approved)); }
function goWeek(d) { wk = monday(d); const m = addD(wk, 2); mon = new Date(m.getFullYear(), m.getMonth(), 1); render(); }


/* ---------- Seminer sunan kişinin kendi konusunu yazması ---------- */
export const bosKonu = t => !t || /henüz belirlenmedi/i.test(t);
export function konuFormu(ev) {
  sheet(`<div class="sh"><div><div class="date">Seminer · ${esc(ev.date.split('-').reverse().join('.'))} ${esc(ev.t)}</div><h3>Seminer konun</h3></div><button class="x" type="button" aria-label="Kapat">×</button></div>
  <form id="kf">
    <label for="k-konu">Konu başlığı</label>
    <textarea id="k-konu" maxlength="200" required placeholder="Doku ve organlar neden kıvrılır?">${esc(bosKonu(ev.topic) ? '' : ev.topic)}</textarea>
    <p class="note">Takvimde ve pazartesi bildiriminde bu başlık görünecek.</p>
    <p class="err" id="k-msg"></p>
    <div class="acts"><button class="btn" type="submit">Kaydet</button><button class="btn sec" data-close type="button">Vazgeç</button></div>
  </form>`);
  $('#kf').addEventListener('submit', async e => {
    e.preventDefault();
    const topic = $('#k-konu').value.trim().replace(/\s+/g, ' ');
    if (topic.length < 3) { $('#k-msg').textContent = 'Konu başlığını yaz.'; return; }
    try { await F.updateDoc(F.doc(db, 'events', ev.id), { topic }); closeSheet(); toast('Seminer konun kaydedildi'); }
    catch (x) { console.error(x); $('#k-msg').textContent = 'Kaydedilemedi. Bu seminer senin hesabınla eşleştirilmemiş olabilir; bir yöneticiye haber ver.'; }
  });
}
export const etkinlikler = () => EV;

/* ---------- Yöneticiler için ders ekleme/düzenleme ---------- */
const SINIF = ['Tıp D1', 'Tıp D2', 'Diş D1', 'Diş D2', 'Diş D3', 'Seminer'];
function dersFormu(ev, tarih) {
  const yeni = !ev;
  ev = ev || { s: 'Tıp D1', k: 'T', date: tarih, t: '08:30', e: '10:15', topic: '', who: '', g: '', yer: '', note: '', prep: '', warn: '' };
  const v = k => esc(ev[k] ?? '');
  sheet(`<div class="sh"><h3>${yeni ? 'Ders ekle' : 'Dersi düzenle'}</h3><button class="x" type="button" aria-label="Kapat">×</button></div>
  <form id="df">
    <div class="row">
      <div><label for="d-s">Sınıf</label><select id="d-s">${SINIF.map(x => `<option${x === ev.s ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
      <div><label for="d-k">Tür</label><select id="d-k">${[['T', 'Teorik'], ['U', 'Uygulama'], ['S', 'Sınav'], ['M', 'Seminer']].map(([k, l]) => `<option value="${k}"${k === ev.k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label for="d-g">Grup</label><input id="d-g" value="${v('g')}" placeholder="A"></div>
    </div>
    <div class="row">
      <div><label for="d-date">Tarih</label><input id="d-date" type="date" required value="${v('date')}"></div>
      <div><label for="d-t">Başlangıç</label><input id="d-t" type="time" required value="${v('t')}"></div>
      <div><label for="d-e">Bitiş</label><input id="d-e" type="time" value="${v('e')}"></div>
    </div>
    <div class="row"><div><label for="d-topic">Konu</label><input id="d-topic" required value="${v('topic')}"></div></div>
    <div class="row"><div><label for="d-who">Öğretim üyesi</label><input id="d-who" value="${v('who')}"></div><div><label for="d-yer">Yer</label><input id="d-yer" value="${v('yer')}" placeholder="Derslik-4"></div></div>
    <label for="d-note">Not</label><input id="d-note" value="${v('note')}">
    <label for="d-prep" style="margin-top:10px">Hazırlık notu</label><input id="d-prep" value="${v('prep')}">
    <label for="d-warn" style="margin-top:10px">Uyarı</label><input id="d-warn" value="${v('warn')}">
    <p class="err" id="d-msg"></p>
    <div class="acts"><button class="btn" type="submit">Kaydet</button><button class="btn sec" data-close type="button">Vazgeç</button>${yeni ? '' : '<button class="btn del" type="button" id="d-del">Sil</button>'}</div>
  </form>`);
  $('#df').addEventListener('submit', async e => {
    e.preventDefault();
    const s = $('#d-s').value, body = { s, c: s === 'Seminer' ? 'seminer' : s.startsWith('Diş') ? 'dis' : 'tip', k: $('#d-k').value, date: $('#d-date').value, t: $('#d-t').value, e: $('#d-e').value, topic: $('#d-topic').value.trim() };
    for (const k of ['who', 'g', 'yer', 'note', 'prep', 'warn']) { const x = $('#d-' + k).value.trim(); if (x) body[k] = x; }
    if (!yeni && ev.ders) body.ders = ev.ders;
    if (!yeni && ev.uid && body.k === 'M') body.uid = ev.uid;
    try {
      if (yeni) await F.addDoc(F.collection(db, 'events'), body); else await F.setDoc(F.doc(db, 'events', ev.id), body);
      closeSheet(); toast('Kaydedildi'); goWeek(parse(body.date));
    } catch (x) { $('#d-msg').textContent = 'Kaydedilemedi. Yönetici olarak giriş yaptığından emin ol.'; }
  });
  const del = $('#d-del');
  if (del) del.addEventListener('click', async () => {
    if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Emin misin? Tekrar bas'; return; }
    try { await F.deleteDoc(F.doc(db, 'events', ev.id)); closeSheet(); toast('Silindi'); } catch (x) { $('#d-msg').textContent = 'Silinemedi.'; }
  });
}

export function initTakvim() {
  $('#wprev').addEventListener('click', () => goWeek(addD(wk, -7)));
  $('#wnext').addEventListener('click', () => goWeek(addD(wk, 7)));
  $('#today').addEventListener('click', () => goWeek(thisWeek));
  $('#mprev').addEventListener('click', () => { mon = new Date(mon.getFullYear(), mon.getMonth() - 1, 1); renderMonth(); });
  $('#mnext').addEventListener('click', () => { mon = new Date(mon.getFullYear(), mon.getMonth() + 1, 1); renderMonth(); });
  $('#aytog')?.addEventListener('click', () => { ayAcik = !ayAcik; try { localStorage.setItem('hp-ay-acik', ayAcik ? '1' : '0'); } catch (e) { } const m = addD(wk, 2); mon = new Date(m.getFullYear(), m.getMonth(), 1); renderMonth(); });
  // Süren / biten dersler dakikada bir güncellenir
  setInterval(() => { if (loaded && !document.hidden) renderWeek(); }, 60000);
  $('#mgrid').addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    const d = parse(b.dataset.day); wk = monday(d); render();
    const t = document.querySelector('.day:nth-child(' + Math.min(5, ((d.getDay() + 6) % 7) + 1) + ')');
    if (t && innerWidth < 1000) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('#week').addEventListener('click', async e => {
    if (await anlaticiTikla(e.target)) return;
    const gz = e.target.closest('[data-gozetmen]'); if (gz) return gozetmenFormu(gz.dataset.gozetmen);
    const kg = e.target.closest('[data-kagit]'); if (kg) return sinavKagidiAc(kg.dataset.kagit);
    const b = e.target.closest('[data-duzenle],[data-ekle],[data-konu]');
    if (!b) {
      // Karta dokununca preparatlar ve Düzenle açılır/kapanır (düğme ve bağlantılar hariç)
      const kart = e.target.closest('.ev.acilir');
      if (kart && !e.target.closest('button,a,input,select')) { const k = kart.dataset.ac; acik.has(k) ? acik.delete(k) : acik.add(k); kart.classList.toggle('acik'); }
      return;
    }
    if (b.dataset.konu) return konuFormu(EV.find(x => x.id === b.dataset.konu));
    if (b.dataset.ekle) dersFormu(null, b.dataset.ekle); else dersFormu(EV.find(x => x.id === b.dataset.duzenle));
  });
  onState(() => render());
  onAnlaticiDegis(() => render());
  onGozetmenDegis(() => render());
  $$('.chip[data-f]').forEach(b => b.addEventListener('click', () => { f = b.dataset.f; try { localStorage.setItem('hp-filter', f); } catch (e) { } render(); }));
  render();

  if (ready) {
    let gotE = false, gotN = false;
    // Veritabanında program yoksa uygulamayla gelen dosyadaki program gösterilir
    const done = () => { if (!(gotE && gotN)) return; if (!EV.length) loadStatic(); else { loaded = true; fromDb = true; render(); } };
    F.onSnapshot(F.collection(db, 'events'), s => { EV = s.docs.map(d => ({ id: d.id, ...d.data() })); gotE = true; done(); },
      () => loadStatic());
    F.onSnapshot(F.collection(db, 'ozelgunler'), s => { OZ = s.docs.map(d => ({ id: d.id, ...d.data() })); ozSubs.forEach(fn => fn(OZ)); render(); }, () => { });
    F.onSnapshot(F.collection(db, 'notices'), s => { NO = s.docs.map(d => ({ id: d.id, ...d.data() })); gotN = true; done(); },
      () => { gotN = true; done(); });
  } else loadStatic();
}

// Sunucudaki takvim boşsa ya da ayarlanmamışsa, programı uygulamayla gelen dosyadan gösterir
function loadStatic() {
  fetch('data/events.json').then(r => r.json()).then(j => { EV = j.events || []; NO = j.notices || []; loaded = true; render(); })
    .catch(() => { $('#week').innerHTML = '<p class="note">Program yüklenemedi. Sayfayı yenileyin.</p>'; });
}
export const rerenderTakvim = render;
