// Laboratuvar sorumluları: her hafta iki kişi. Herkes listeyi görür, yönetici ekler/düzenler.
// Sorumlu kişiye "Bugün" kartında görünür; pazartesi sabahı ve önceki cuma bildirim gider (sunucu).
import { $, esc, state, onState, toast } from './util.js';
import { ready, db, F } from './veri.js';
import { isoGun, gunEkle, pazartesi, eslestir, kisiUid, listeCoz } from './labortak.js';

let haftalar = [], uyeler = [], unsub = null, gecmisAcik = false, duzenle = null;
const dinleyen = new Set();
export const onLabDegis = fn => dinleyen.add(fn);

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const tarih = iso => { const [, m, d] = iso.split('-').map(Number); return `${d} ${AY[m - 1]}`; };
export const haftaMetni = pzt => { const c = gunEkle(pzt, 4); return pzt.slice(5, 7) === c.slice(5, 7) ? `${Number(pzt.slice(8))}–${tarih(c)}` : `${tarih(pzt)} – ${tarih(c)}`; };
const onayli = () => uyeler.filter(u => u.onayli && u.rol !== 'hoca');

export const labHaftasi = pzt => haftalar.find(h => h.id === pzt) || null;
export const benVarim = h => !!h && !!state.user && (h.kisiler || []).some(k => kisiUid(k, onayli()) === state.user.uid);
export const ortaklar = h => (h?.kisiler || []).filter(k => kisiUid(k, onayli()) !== state.user?.uid).map(k => k.ad);
export const adlar = h => (h?.kisiler || []).map(k => k.ad).join(' ve ');

function satir(h, buPzt) {
  const ben = benVarim(h), bu = h.id === buPzt;
  return `<div class="li lab-s${ben ? ' ben' : ''}${bu ? ' bu' : ''}">
    <span><span class="nm">${esc(haftaMetni(h.id))}${bu ? ' <span class="pill">bu hafta</span>' : ''}</span><br>
      <span>${(h.kisiler || []).map(k => `<b>${esc(k.ad)}</b>${state.admin && !kisiUid(k, onayli()) ? ' <span class="warn" title="Uygulamadaki bir hesapla eşleşmedi; bildirim gitmez">⚠</span>' : ''}`).join(' · ')}</span>
      ${h.not ? `<br><span class="note">${esc(h.not)}</span>` : ''}</span>
    ${state.admin ? `<span class="acts"><button class="linkbtn" data-labdz="${esc(h.id)}">Düzenle</button><button class="linkbtn" data-labsil="${esc(h.id)}">Sil</button></span>` : ''}
  </div>`;
}

function secim(ad, i, k) {
  const l = onayli().sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  const uid = k ? kisiUid(k, onayli()) : '';
  return `<label>${i}. sorumlu<select name="${ad}"><option value="">—</option>
    ${l.map(u => `<option value="${esc(u.id)}"${u.id === uid ? ' selected' : ''}>${esc(u.ad)}</option>`).join('')}
    ${k && !uid ? `<option value="ad:${esc(k.ad)}" selected>${esc(k.ad)} (hesapsız)</option>` : ''}</select></label>`;
}

function render() {
  const el = $('#v-lab'); if (!el) return;
  if (!ready || !state.approved) { el.innerHTML = '<div class="banner">Listeyi görmek için onaylı bir hesapla <a href="#profil">giriş yap</a>.</div>'; return; }
  const buPzt = pazartesi(isoGun(new Date()));
  const gelecek = haftalar.filter(h => h.id >= buPzt), gecmis = haftalar.filter(h => h.id < buPzt).reverse();
  const benim = gelecek.filter(benVarim), bu = labHaftasi(buPzt);
  const dz = duzenle ? labHaftasi(duzenle) : null;
  el.innerHTML = `<div class="card" style="max-width:none">
      <h3>🧪 Laboratuvar sorumluları</h3>
      <p style="margin:4px 0 0">${bu ? `Bu hafta: <b>${esc(adlar(bu))}</b>` : '<span class="note">Bu hafta için sorumlu yazılmamış.</span>'}</p>
      ${benim.length ? `<p class="note" style="margin:4px 0 0">Senin haftaların: ${benim.map(h => esc(haftaMetni(h.id))).join(', ')}</p>` : ''}
    </div>
    <div class="card" style="max-width:none">
      ${gelecek.length ? `<div class="list">${gelecek.map(h => satir(h, buPzt)).join('')}</div>` : '<p class="note">Önümüzdeki haftalar için liste yok.</p>'}
      ${gecmis.length ? `<button class="linkbtn" data-labgecmis>${gecmisAcik ? 'Geçmiş haftaları gizle' : `Geçmiş haftalar (${gecmis.length})`}</button>
        ${gecmisAcik ? `<div class="list">${gecmis.map(h => satir(h, buPzt)).join('')}</div>` : ''}` : ''}
    </div>
    ${state.admin ? `<form class="card" id="f-lab" style="max-width:none">
      <h3>${dz ? 'Haftayı düzenle' : 'Hafta ekle'}</h3>
      <div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(10em,1fr));align-items:end">
        <label>Haftanın herhangi bir günü<input type="date" name="gun" required value="${dz ? dz.id : ''}"></label>
        ${secim('k1', 1, dz?.kisiler?.[0])}${secim('k2', 2, dz?.kisiler?.[1])}
        <label style="grid-column:1/-1">Not (isteğe bağlı)<input name="not" maxlength="120" value="${esc(dz?.not || '')}" placeholder="Ör. Cuma tatil"></label>
      </div>
      <div class="acts" style="margin-top:8px"><button class="btn">Kaydet</button>${dz ? '<button type="button" class="btn sec" data-labvazgec>Vazgeç</button>' : ''}</div>
    </form>
    <form class="card" id="f-labtoplu" style="max-width:none">
      <h3>Toplu ekle</h3>
      <p class="note">Her satıra bir hafta: tarih ve iki ad. Tablodan kopyalayıp yapıştırabilirsin. Aynı haftada kayıt varsa yenisi onun yerine geçer. Adlar üyelerle ilk addan eşleşir.</p>
      <textarea name="metin" rows="6" placeholder="07.12.2026 Buket, Gülşah\n14.12.2026 Fatoş, Özden"></textarea>
      <button class="btn" style="margin-top:8px">Ekle</button>
      <p class="err" id="lab-err"></p>
    </form>` : ''}`;
}

function kisiOku(v) {
  if (!v) return null;
  if (v.startsWith('ad:')) return { ad: v.slice(3), uid: null };
  const u = uyeler.find(x => x.id === v); return u ? { ad: u.ad, uid: u.id } : null;
}

async function kaydet(f) {
  const pzt = pazartesi(f.gun.value), kisiler = [kisiOku(f.k1.value), kisiOku(f.k2.value)].filter(Boolean);
  if (!kisiler.length) { toast('En az bir kişi seç'); return; }
  const veri = { kisiler }; if (f.not.value.trim()) veri.not = f.not.value.trim();
  try {
    const b = F.writeBatch();
    if (duzenle && duzenle !== pzt) b.delete(F.doc(db, 'labSorumlu', duzenle));
    b.set(F.doc(db, 'labSorumlu', pzt), veri); await b.commit();
    duzenle = null; toast('Kaydedildi'); render();
  } catch (x) { console.error(x); toast('Kaydedilemedi'); }
}

async function topluEkle(f) {
  const err = $('#lab-err'), { haftalar: l, hatalar } = listeCoz(f.metin.value);
  if (hatalar.length) { err.textContent = hatalar.slice(0, 4).join(' · ') + (hatalar.length > 4 ? ' …' : ''); return; }
  if (!l.length) { err.textContent = 'Eklenecek satır bulunamadı.'; return; }
  const b = F.writeBatch(), eslesmeyen = new Set();
  for (const h of l) {
    const kisiler = h.adlar.map(ad => { const uid = eslestir(ad, onayli()); if (!uid) eslesmeyen.add(ad); return { ad, uid }; });
    b.set(F.doc(db, 'labSorumlu', h.hafta), h.not ? { kisiler, not: h.not } : { kisiler });
  }
  try {
    await b.commit(); f.metin.value = ''; err.textContent = '';
    toast(`${l.length} hafta eklendi`);
    if (eslesmeyen.size) err.textContent = `Hesapla eşleşmeyen adlar: ${[...eslesmeyen].join(', ')}. Onlara bildirim gitmez; hesap açınca "Düzenle" ile eşleştir.`;
  } catch (x) { console.error(x); err.textContent = 'Kaydedilemedi.'; }
}

export function initLab() {
  const el = $('#v-lab');
  if (el) {
    el.addEventListener('submit', e => {
      e.preventDefault();
      if (e.target.id === 'f-lab') kaydet(e.target); else if (e.target.id === 'f-labtoplu') topluEkle(e.target);
    });
    el.addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return;
      if ('labgecmis' in b.dataset) { gecmisAcik = !gecmisAcik; render(); }
      else if ('labvazgec' in b.dataset) { duzenle = null; render(); }
      else if (b.dataset.labdz) { duzenle = b.dataset.labdz; render(); $('#f-lab')?.scrollIntoView({ behavior: 'smooth' }); }
      else if (b.dataset.labsil) {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; return; }
        try { await F.deleteDoc(F.doc(db, 'labSorumlu', b.dataset.labsil)); toast('Silindi'); } catch (x) { toast('Silinemedi'); }
      }
    });
  }
  // Form doluyken gelen eşitleme formu silmesin
  const yeniden = () => { const a = document.activeElement; if (!el || !el.contains(a) || a.tagName === 'BUTTON' || a === document.body) render(); dinleyen.forEach(f => f()); };
  onState(s => {
    if (ready && s.approved && !unsub) {
      const u1 = F.onSnapshot(F.collection(db, 'labSorumlu'), q => { haftalar = q.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.id.localeCompare(b.id)); yeniden(); }, () => { });
      const u2 = F.onSnapshot(F.collection(db, 'users'), q => { uyeler = q.docs.map(d => ({ id: d.id, ...d.data() })); yeniden(); }, () => { });
      unsub = () => { u1(); u2(); };
    }
    if (!s.approved && unsub) { unsub(); unsub = null; haftalar = []; }
    render();
  });
}
