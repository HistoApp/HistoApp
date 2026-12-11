// Uygulama anlatıcısı ve okçusu (mikroskopta okla gösteren) seçimi: asistan boş bir konuya "Anlatıcı ol" / "Okçu ol" der
// ya da kendininkini bırakır; yönetici atar ya da değiştirir. Takvim ve Masalar ekranı ortak kullanır.
// anlaticilar/<konuId> ve okcular/<konuId> = { s, topic, ad, uid }
import { esc, state, onState, toast, sheet, closeSheet, konuId, $ } from './util.js';
import { ready, db, F } from './veri.js';

const ROL = {
  anl: { kol: 'anlaticilar', ad: 'Anlatıcı', degistir: 'Anlatıcıyı değiştir', ata: 'Anlatıcı ata', ol: '🎤 Anlatıcı ol', birak: 'Anlatıcılığı bırak', not: 'Anlatıcı bu konunun bütün gruplarında geçerlidir ve uygulamadan bir gün önce bildirim alır.' },
  okc: { kol: 'okcular', ad: 'Okçu', degistir: 'Okçuyu değiştir', ata: 'Okçu ata', ol: '👉 Okçu ol', birak: 'Okçuluğu bırak', not: 'Okçu mikroskopta okla gösterir; bu konunun bütün gruplarında geçerlidir ve uygulamadan bir gün önce bildirim alır.' }
};
let kayit = {}, okcu = {}, kisiler = [], unsubU = null;
const kayitlar = r => r === 'okc' ? okcu : kayit;
const dinleyiciler = new Set();
const haber = () => dinleyiciler.forEach(fn => fn());
export const onAnlaticiDegis = fn => dinleyiciler.add(fn);
export const anlaticiKaydi = (s, topic) => kayit[konuId(s, topic)] || null;
export const okcuKaydi = (s, topic) => okcu[konuId(s, topic)] || null;

const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const veri = e => `data-s="${esc(e.s)}" data-topic="${esc(e.topic)}"`;

// Bir uygulama kartının altına konacak düğmeler
export function anlaticiDugmeleri(e) {
  if (!ready || !state.approved || !e.date || e.date < bugun()) return '';
  const ben = state.user.uid, id = konuId(e.s, e.topic), d = [];
  for (const [r, R] of Object.entries(ROL)) {
    const a = kayitlar(r)[id], diger = kayitlar(r === 'anl' ? 'okc' : 'anl')[id];
    if (!a?.uid && !a?.ad) { if (diger?.uid !== ben) d.push(`<button class="btn sec kucuk" data-anl="ol" data-rol="${r}" ${veri(e)}>${R.ol}</button>`); }
    else if (a.uid === ben) d.push(`<button class="linkbtn" data-anl="birak" data-rol="${r}" ${veri(e)}>${R.birak}</button>`);
    if (state.admin) d.push(`<button class="linkbtn" data-anl="ata" data-rol="${r}" ${veri(e)}>${a?.uid || a?.ad ? R.degistir : R.ata}</button>`);
  }
  return d.length ? `<div class="anl-b">${d.join('')}</div>` : '';
}

// Anlatıcı ve okçu tek blokta: her rol bir satır (simge · rol · kişi · durum · işlem)
// ek.ad(uid) güncel adı, ek.durum[r] katılım durumunu ('evet'/'hayir') verir
export function rolSatirlari(e, ek = {}) {
  const id = konuId(e.s, e.topic), ben = state.user?.uid, aktif = ready && state.approved && e.date && e.date >= bugun();
  const satirlar = Object.entries(ROL).map(([r, R]) => {
    const a = kayitlar(r)[id], diger = kayitlar(r === 'anl' ? 'okc' : 'anl')[id];
    const ad = (a?.uid && ek.ad?.(a.uid)) || a?.ad || '', d = ek.durum?.[r];
    const is = [];
    if (aktif && !ad && diger?.uid !== ben) is.push(`<button class="rol-b ana" data-anl="ol" data-rol="${r}" ${veri(e)}>Ben olurum</button>`);
    if (aktif && a?.uid === ben) is.push(`<button class="rol-b" data-anl="birak" data-rol="${r}" ${veri(e)}>Bırak</button>`);
    if (aktif && state.admin) is.push(`<button class="rol-b" data-anl="ata" data-rol="${r}" ${veri(e)}>${ad ? 'Değiştir' : 'Ata'}</button>`);
    if (!ad && !is.length) return '';
    return `<div class="rol${a?.uid === ben ? ' benim' : ''}"><span class="rol-i" aria-hidden="true">${r === 'anl' ? '🎤' : '👉'}</span><span class="rol-ad">${R.ad}</span>
      <span class="rol-k">${ad ? `<b>${esc(ad)}${a?.uid === ben ? ' (sen)' : ''}</b>` : `<span class="mute">${is.length ? '—' : 'Belirlenmedi'}</span>`}${d === 'hayir' ? ' <span class="pill wait">gelemiyor</span>' : d === 'evet' ? ' <span class="pill">onayladı</span>' : ''}</span>
      ${is.length ? `<span class="rol-is">${is.join('')}</span>` : ''}</div>`;
  }).join('');
  return satirlar ? `<div class="roller">${satirlar}</div>` : '';
}

async function ata(s, topic, uid, r = 'anl') {
  const id = konuId(s, topic), kol = ROL[r].kol;
  if (!uid) return F.deleteDoc(F.doc(db, kol, id));
  const ad = uid === state.user.uid ? state.profile?.ad : kisiler.find(u => u.id === uid)?.ad;
  return F.setDoc(F.doc(db, kol, id), { s, topic, ad: ad || '', uid });
}

function ataFormu(s, topic, r = 'anl') {
  const a = kayitlar(r)[konuId(s, topic)], R = ROL[r];
  sheet(`<div class="sh"><div><div class="date">${esc(s)} · Uygulama</div><h3>${esc(topic)}</h3></div><button class="x" type="button" aria-label="Kapat">×</button></div>
  <form id="anf">
    <label for="an-k">${R.ad}</label>
    <select id="an-k"><option value="">Belirlenmedi</option>${kisiler.filter(u => u.onayli && u.rol !== 'hoca').sort((x, y) => x.ad.localeCompare(y.ad, 'tr')).map(u => `<option value="${esc(u.id)}"${a?.uid === u.id ? ' selected' : ''}>${esc(u.ad)}</option>`).join('')}</select>
    <p class="note">${R.not}</p>
    <div class="acts"><button class="btn" type="submit">Kaydet</button><button class="btn sec" data-close type="button">Vazgeç</button></div>
  </form>`);
  $('#anf').addEventListener('submit', async ev => {
    ev.preventDefault();
    try { await ata(s, topic, $('#an-k').value, r); closeSheet(); toast(R.ad + ' kaydedildi'); }
    catch (x) { console.error(x); toast('Kaydedilemedi'); }
  });
}

// Takvim ve Masalar ekranının tıklama dinleyicisinden çağrılır; düğme bu modülünse true döner
export async function anlaticiTikla(hedef) {
  const b = hedef.closest?.('[data-anl]'); if (!b) return false;
  const { s, topic } = b.dataset, r = b.dataset.rol || 'anl', R = ROL[r];
  try {
    if (b.dataset.anl === 'ata') ataFormu(s, topic, r);
    else if (b.dataset.anl === 'ol') {
      await ata(s, topic, state.user.uid, r);
      toast(R.ad + ' oldun · konunun bütün gruplarında geçerli');
    } else if (b.dataset.anl === 'birak') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin? Tekrar bas'; return true; }
      await ata(s, topic, null, r); toast(R.birak.replace('ı bırak', 'ı bıraktın').replace('u bırak', 'u bıraktın'));
    }
  } catch (x) { console.error(x); toast('Kaydedilemedi. Başka biri az önce almış olabilir.'); }
  return true;
}

export function initAnlatici() {
  if (!ready) return;
  F.onSnapshot(F.collection(db, 'anlaticilar'), q => { kayit = {}; q.docs.forEach(d => { kayit[d.id] = d.data(); }); haber(); }, () => { });
  F.onSnapshot(F.collection(db, 'okcular'), q => { okcu = {}; q.docs.forEach(d => { okcu[d.id] = d.data(); }); haber(); }, () => { });
  onState(s => {
    if (s.approved && !unsubU) unsubU = F.onSnapshot(F.collection(db, 'users'), q => { kisiler = q.docs.map(d => ({ id: d.id, ...d.data() })); }, () => { });
    if (!s.approved && unsubU) { unsubU(); unsubU = null; kisiler = []; }
  });
}
