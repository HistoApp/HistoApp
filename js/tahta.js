// Uygulama tahtaları: uygulamada tahtaya yazılan "Preparat no · Organ · Görülecek yapılar" tablosu.
// Her tahta bir ya da birkaç uygulama konusuna bağlanır; o uygulamanın kartında önerilir. Bütün üyeler ekleyip düzenleyebilir.
// Kayıt: tahtalar/<id> = { baslik, konular: [konuId], satirlar: [{ no, organ, yapilar }], tarihler: ['2026-12-15'], guncelleyen, t }
// tarihler: tahtanın uygulamada yazıldığı/kullanıldığı günler (en yenisi sonda)
import { $, esc, state, onState, toast, sheet, closeSheet, konuId, trLower } from './util.js';
import { ready, db, F } from './veri.js';
import { onEvents } from './takvim.js';
import { HAZIR } from './tahta-hazir.js';

const SINIF_SIRA = ['Tıp D1', 'Tıp D2', 'Diş D1', 'Diş D2', 'Diş D3'];
let TAHTALAR = [], KONULAR = [], unsub = null, ara = '', sinifF = (() => { try { return localStorage.getItem('hp-tahta-sinif') || 'all'; } catch (e) { return 'all'; } })();
const dinleyen = new Set();
export const onTahtaDegis = fn => dinleyen.add(fn);
const haber = () => { dinleyen.forEach(f => f()); render(); };

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const trTarih = g => { const [y, a, d] = g.split('-').map(Number); return `${d} ${AYLAR[a - 1]} ${y}`; };
const bugunIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tarihleri = t => [...new Set(t.tarihler || [])].sort();
const sonTarih = t => tarihleri(t).slice(-1)[0] || '';
const konuAdi = k => { const x = KONULAR.find(y => y.k === k); return x ? `${x.s} · ${x.topic}` : null; };

// Benzer konu: "Erkek Genital Sistemi" ↔ "Erkek Genital Sistemi Histolojisi" ↔ "Ürogenital Sistem Histolojisi"
const BOS = new Set(['histolojisi', 'histoloji', 'histolojik', 'sistemi', 'sistem', 've', 'dokusu', 'doku', 'yapısı', 'tipleri', 'uygulaması', 'organların']);
const kelimeler = t => trLower(t).replace(/[^a-zçğıöşü0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !BOS.has(w));
function benzer(a, b) {
  const x = kelimeler(a), y = kelimeler(b);
  return x.some(p => y.some(q => p === q || (p.length >= 6 && q.length >= 6 && (p.includes(q) || q.includes(p)))));
}

// Bir uygulamanın kartı için: bağlı tahtalar ve (yoksa) benzer konudaki tahtalar
export function tahtaOnerisi(s, topic) {
  const k = konuId(s, topic);
  const bagli = TAHTALAR.filter(t => (t.konular || []).includes(k)).sort((a, b) => sonTarih(b).localeCompare(sonTarih(a)));
  const benzerler = bagli.length ? [] : TAHTALAR.filter(t => benzer(t.baslik, topic) || (t.konular || []).some(x => { const n = KONULAR.find(y => y.k === x); return n && benzer(n.topic, topic); }));
  return { k, bagli, benzerler };
}
export function tahtaDugmeleri(s, topic) {
  if (!state.approved) return '';
  const { k, bagli, benzerler } = tahtaOnerisi(s, topic);
  if (bagli.length) return `<div class="tahta-d">${bagli.map(t => `<button class="btn sec" data-tahta-ac="${esc(t.id)}">📋 Tahta: ${esc(t.baslik)} <span class="note">· ${(t.satirlar || []).length} preparat${sonTarih(t) ? ' · ' + esc(trTarih(sonTarih(t))) : ''}</span></button>`).join('')}</div>`;
  if (benzerler.length) return `<div class="tahta-d"><span class="note">Önerilen tahta:</span> ${benzerler.slice(0, 3).map(t => `<button class="linkbtn" data-tahta-ac="${esc(t.id)}" data-konu="${esc(k)}">📋 ${esc(t.baslik)}</button>`).join(' ')}</div>`;
  return `<div class="tahta-d"><button class="linkbtn" data-tahta-yeni="${esc(k)}">+ Bu uygulamanın tahtasını ekle</button></div>`;
}

// Görülecek yapılar: satır satır; "* " ya da "- " madde, baştaki her iki boşluk bir girinti
function yapilarHtml(metin) {
  return String(metin || '').split('\n').filter(l => l.trim()).map(l => {
    const girinti = Math.min(4, Math.floor((l.match(/^ */)[0].length) / 2));
    let t = l.trim().replace(/->/g, '→'), madde = false;
    if (/^!\s*/.test(t)) return `<div class="ty dk" style="--g:${girinti}">${esc(t.replace(/^!\s*/, ''))}</div>`;
    if (/^[*-]\s+/.test(t)) { t = t.replace(/^[*-]\s+/, ''); madde = true; }
    return `<div class="ty${madde ? ' m' : ''}" style="--g:${girinti}">${esc(t)}</div>`;
  }).join('');
}
const satirHtml = r => `<div class="tahta-s">
  <div class="tahta-bas"><button class="pill tahta-no" data-arsivkod="${esc(String(r.no || '').split(/[ ,(]/)[0])}" title="Arşivde ara">${esc(r.no || '—')}</button><b>${esc(r.organ || '')}</b></div>
  <div class="tahta-y">${yapilarHtml(r.yapilar)}</div></div>`;

function goster(id, konu) {
  const t = TAHTALAR.find(x => x.id === id); if (!t) return;
  const bagliDegil = state.approved && konu && !(t.konular || []).includes(konu);
  sheet(`<button class="x" aria-label="Kapat">×</button>
    <h3 style="margin-top:0">📋 ${esc(t.baslik)}</h3>
    <p class="note" style="margin-top:-6px">${(t.konular || []).map(konuAdi).filter(Boolean).map(esc).join(' · ') || 'Henüz bir uygulamaya bağlı değil'}</p>
    <p class="tahta-tar">📅 ${tarihleri(t).length ? tarihleri(t).map(g => `<span class="pill">${esc(trTarih(g))}</span>`).join(' ') : '<span class="mute">Tarih eklenmemiş</span>'}
      ${state.approved && !tarihleri(t).includes(bugunIso()) ? `<button class="linkbtn" data-tahta-bugun="${esc(t.id)}">+ Bugün</button>` : ''}</p>
    ${bagliDegil ? `<div class="banner" style="margin:8px 0">Bu tahta bu uygulamaya bağlı değil. <button class="linkbtn" data-tahta-bagla="${esc(t.id)}" data-konu="${esc(konu)}">Bu uygulamaya bağla</button></div>` : ''}
    <div class="tahta">${(t.satirlar || []).map(satirHtml).join('') || '<p class="note">Satır yok.</p>'}</div>
    <p class="note">${state.approved ? 'Preparat numarasına dokununca arşivde o kod aranır.' : ''}${t.guncelleyen ? ` Son düzenleyen: ${esc(t.guncelleyen)}.` : ''}</p>
    ${state.approved ? `<div class="acts"><button class="btn sec" data-tahta-duzenle="${esc(t.id)}">Düzenle</button></div>` : ''}`);
}

// ---- Düzenleme ----
function satirForm(r = {}, i) {
  return `<fieldset class="tahta-f" data-i="${i}">
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:8px">
      <label>Preparat no<input name="no" maxlength="60" value="${esc(r.no || '')}" placeholder="55-1, 55-a"></label>
      <label>Organ<input name="organ" maxlength="60" value="${esc(r.organ || '')}" placeholder="Testis"></label>
    </div>
    <label>Görülecek yapılar<textarea name="yapilar" rows="5" maxlength="1500" placeholder="* Kapsül → t. albuginea&#10;* Seminifer tübüller&#10;  → Sertoli hücresi">${esc(r.yapilar || '')}</textarea></label>
    <div class="acts"><button type="button" class="linkbtn" data-tf="yukari">↑ Yukarı</button><button type="button" class="linkbtn" data-tf="sil">Satırı sil</button></div>
  </fieldset>`;
}
function formOku(f) {
  const satirlar = [...f.querySelectorAll('.tahta-f')].map(fs => ({ no: fs.querySelector('[name=no]').value.trim(), organ: fs.querySelector('[name=organ]').value.trim(), yapilar: fs.querySelector('[name=yapilar]').value.replace(/\s+$/g, '') }))
    .filter(r => r.no || r.organ || r.yapilar.trim());
  const tarihler = [...new Set([...f.querySelectorAll('[name=tarih]')].map(x => x.value).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)))].sort();
  return { baslik: f.baslik.value.trim(), konular: [...f.querySelectorAll('.ders-cks input:checked')].map(x => x.value), satirlar, tarihler };
}
function duzenle(id, onKonu) {
  const t = id ? TAHTALAR.find(x => x.id === id) : { baslik: onKonu ? (KONULAR.find(y => y.k === onKonu)?.topic || '') : '', konular: onKonu ? [onKonu] : [], satirlar: [{}] };
  if (!t) return;
  sheet(`<button class="x" aria-label="Kapat">×</button>
    <h3 style="margin-top:0">${id ? 'Tahtayı düzenle' : 'Yeni tahta'}</h3>
    <form id="f-tahta" data-id="${esc(id || '')}">
      <label>Başlık<input name="baslik" required maxlength="80" value="${esc(t.baslik || '')}" placeholder="Erkek Genital Sistem"></label>
      <div class="tf-tarih"><span class="lbl">Uygulamada yazıldığı tarihler</span>
        <div id="tf-tarihler">${(tarihleri(t).length ? tarihleri(t) : (id ? [] : [bugunIso()])).map(g => `<input type="date" name="tarih" value="${esc(g)}">`).join('')}</div>
        <button type="button" class="linkbtn" data-tf="tarih">+ Tarih ekle</button> <span class="note">(silmek için tarihi temizle)</span></div>
      <div id="tf-satirlar">${(t.satirlar || []).map(satirForm).join('')}</div>
      <button type="button" class="btn sec" data-tf="ekle" style="margin:6px 0 12px">+ Satır ekle</button>
      <details${id ? '' : ' open'}><summary>Hangi uygulamalarda önerilsin? (${(t.konular || []).length})</summary>
        <div class="cks ders-cks">${SINIF_SIRA.map(sn => { const d = KONULAR.filter(x => x.s === sn); return d.length ? `<div class="ders-g">${esc(sn)}</div>` + d.map(x => `<label><input type="checkbox" value="${esc(x.k)}"${(t.konular || []).includes(x.k) ? ' checked' : ''}> ${esc(x.topic)}</label>`).join('') : ''; }).join('')}</div>
      </details>
      <p class="note">Görülecek yapılarda her satır bir madde: "* " ile madde başlat, alt madde için başa iki boşluk koy. "->" yazarsan ok (→) olur. "!" ile başlayan satır sarı "dikkat" notu olarak görünür.</p>
      <div class="acts"><button class="btn">Kaydet</button>${id ? '<button type="button" class="btn del" data-tf="tahtasil">Tahtayı sil</button>' : ''}</div>
      <p class="err" id="tf-err"></p>
    </form>`);
}
async function kaydet(f) {
  const v = formOku(f), id = f.dataset.id;
  if (!v.baslik) { $('#tf-err').textContent = 'Başlık yaz.'; return; }
  if (!v.satirlar.length) { $('#tf-err').textContent = 'En az bir satır doldur.'; return; }
  const veri = { ...v, guncelleyen: state.profile?.ad || '', t: F.serverTimestamp() };
  try {
    if (id) await F.setDoc(F.doc(db, 'tahtalar', id), veri); else await F.addDoc(F.collection(db, 'tahtalar'), veri);
    toast('Tahta kaydedildi'); closeSheet();
  } catch (x) { console.error(x); $('#tf-err').textContent = 'Kaydedilemedi.'; }
}

const hazirBul = t => HAZIR.find(h => trLower(h.baslik) === trLower(t.baslik));
const hazirFarkli = t => { const h = hazirBul(t); return !!h && JSON.stringify(h.satirlar) !== JSON.stringify((t.satirlar || []).map(r => ({ no: r.no, organ: r.organ, yapilar: r.yapilar }))); };
async function hazirGuncelle(id, b) {
  const t = TAHTALAR.find(x => x.id === id), h = t && hazirBul(t); if (!h) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; return; }
  try { await F.updateDoc(F.doc(db, 'tahtalar', id), { satirlar: h.satirlar, guncelleyen: state.profile?.ad || '', t: F.serverTimestamp() }); toast('Tahta güncellendi'); } catch (x) { toast('Güncellenemedi'); }
}

async function hazirlariEkle() {
  const bul = (s, topic) => KONULAR.find(x => x.s === s && trLower(x.topic) === trLower(topic))?.k;
  const b = F.writeBatch();
  for (const h of HAZIR) {
    if (TAHTALAR.some(t => trLower(t.baslik) === trLower(h.baslik))) continue;
    b.set(F.doc(F.collection(db, 'tahtalar')), { baslik: h.baslik, konular: h.konuAdlari.map(([s, t]) => bul(s, t)).filter(Boolean), satirlar: h.satirlar, ...(h.tarihler ? { tarihler: h.tarihler } : {}), guncelleyen: state.profile?.ad || '', t: F.serverTimestamp() });
  }
  try { await b.commit(); toast('Örnek tahtalar eklendi'); } catch (x) { console.error(x); toast('Eklenemedi'); }
}

// ---- Liste ekranı (Araçlar → Uygulama tahtaları) ----
function render() {
  const el = $('#v-tahta'); if (!el) return;
  if (!ready || !state.approved) { el.innerHTML = '<div class="banner">Tahtaları görmek için onaylı bir hesapla <a href="#profil">giriş yap</a>.</div>'; return; }
  const q = trLower(ara.trim());
  const l = TAHTALAR.filter(t => !q || trLower([t.baslik, ...tarihleri(t).map(trTarih), ...(t.satirlar || []).flatMap(r => [r.no, r.organ, r.yapilar])].join(' ')).includes(q))
    .sort((a, b) => a.baslik.localeCompare(b.baslik, 'tr'));
  // Tahtanın bağlı olduğu sınıflar (Tıp D1, Diş D2 …); bir tahta birden çok sınıfta görünebilir
  const siniflari = t => [...new Set((t.konular || []).map(k => KONULAR.find(x => x.k === k)?.s).filter(Boolean))];
  const kart = (t, sn) => `<div class="card tahta-k" style="max-width:none">
      <div class="tahta-kb"><span><b>${esc(t.baslik)}</b><br><span class="note">${(t.konular || []).map(k => KONULAR.find(x => x.k === k)).filter(Boolean).filter(x => !sn || x.s === sn).map(x => esc(x.topic)).join(' · ') || 'Bir uygulamaya bağlı değil'}</span></span>
        <span class="acts"><button class="btn sec" data-tahta-ac="${esc(t.id)}">Aç</button></span></div>
      <p class="note" style="margin:6px 0 0">${(t.satirlar || []).map(r => esc(r.organ)).join(' · ')}</p>
      ${sonTarih(t) ? `<p class="note" style="margin:4px 0 0">📅 ${tarihleri(t).map(trTarih).map(esc).join(' · ')}</p>` : ''}
      ${hazirFarkli(t) ? `<p class="note" style="margin:6px 0 0">Hazır içerikte ipuçlarıyla yeni bir sürüm var. <button class="linkbtn" data-tahta-guncelle="${esc(t.id)}">Güncelle</button> <span class="mute">(bu tahtada yaptığın değişikliklerin üzerine yazar)</span></p>` : ''}</div>`;
  const gruplar = [...SINIF_SIRA, ''].filter(sn => sinifF === 'all' || sn === sinifF)
    .map(sn => ({ sn, l: l.filter(t => sn ? siniflari(t).includes(sn) : !siniflari(t).length) })).filter(g => g.l.length);
  const eksikHazir = HAZIR.filter(h => !TAHTALAR.some(t => trLower(t.baslik) === trLower(h.baslik)));
  const odak = document.activeElement?.id === 'tahta-ara';
  el.innerHTML = `<div class="card" style="max-width:none">
      <h3>📋 Uygulama tahtaları</h3>
      <p class="note" style="margin-top:4px">Uygulamada tahtaya yazdığımız preparat no · organ · görülecek yapılar tabloları. Bağlı olduğu uygulamanın kartında "Tahta" olarak görünür.</p>
      <div class="acts" style="margin-top:8px"><button class="btn" data-tahta-yeni="">+ Yeni tahta</button>${eksikHazir.length ? `<button class="btn sec" data-tahta-hazir>Örnek tahtaları ekle (${eksikHazir.length})</button>` : ''}</div>
      <input id="tahta-ara" type="search" placeholder="Organ, yapı ya da preparat no ara" value="${esc(ara)}" style="margin-top:10px">
    </div>
    <div class="chips" role="group" aria-label="Sınıf">${['all', ...SINIF_SIRA].map(sn => `<button class="chip" data-tsinif="${sn}" aria-pressed="${sinifF === sn}">${sn === 'all' ? 'Tümü' : sn}</button>`).join('')}</div>
    ${gruplar.map(g => `<h3 class="tahta-grup">${g.sn ? esc(g.sn) : 'Bir uygulamaya bağlı olmayanlar'} <span class="note">· ${g.l.length}</span></h3>${g.l.map(t => kart(t, g.sn)).join('')}`).join('') || `<p class="note">${q ? 'Aramaya uyan tahta yok.' : 'Henüz tahta yok.'}</p>`}`;
  if (odak) { const i = $('#tahta-ara'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

export function initTahta() {
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-tahta-bugun],[data-tahta-ac],[data-tahta-yeni],[data-tahta-duzenle],[data-tahta-bagla],[data-tahta-hazir],[data-tahta-guncelle],[data-tsinif],[data-tf]'); if (!b) return;
    if (b.dataset.tahtaBugun) {
      const t = TAHTALAR.find(x => x.id === b.dataset.tahtaBugun); if (!t) return;
      try { await F.updateDoc(F.doc(db, 'tahtalar', t.id), { tarihler: [...new Set([...tarihleri(t), bugunIso()])].sort() }); toast('Bugünün tarihi eklendi'); closeSheet(); } catch (x) { toast('Kaydedilemedi'); }
      return;
    }
    if (b.dataset.tahtaAc) return goster(b.dataset.tahtaAc, b.dataset.konu);
    if ('tahtaYeni' in b.dataset) return duzenle(null, b.dataset.tahtaYeni || null);
    if (b.dataset.tahtaDuzenle) return duzenle(b.dataset.tahtaDuzenle);
    if ('tahtaHazir' in b.dataset) { b.disabled = true; return hazirlariEkle(); }
    if (b.dataset.tahtaGuncelle) return hazirGuncelle(b.dataset.tahtaGuncelle, b);
    if (b.dataset.tsinif) { sinifF = b.dataset.tsinif; try { localStorage.setItem('hp-tahta-sinif', sinifF); } catch (e) { } return render(); }
    if (b.dataset.tahtaBagla) {
      const t = TAHTALAR.find(x => x.id === b.dataset.tahtaBagla); if (!t) return;
      try { await F.updateDoc(F.doc(db, 'tahtalar', t.id), { konular: [...new Set([...(t.konular || []), b.dataset.konu])] }); toast('Uygulamaya bağlandı'); closeSheet(); } catch (x) { toast('Bağlanamadı'); }
      return;
    }
    const f = $('#f-tahta'); if (!f) return;
    if (b.dataset.tf === 'tarih') { $('#tf-tarihler').insertAdjacentHTML('beforeend', `<input type="date" name="tarih" value="${bugunIso()}">`); return; }
    if (b.dataset.tf === 'ekle') { const kap = $('#tf-satirlar'); kap.insertAdjacentHTML('beforeend', satirForm({}, kap.children.length)); kap.lastElementChild.querySelector('input').focus(); }
    else if (b.dataset.tf === 'sil') b.closest('.tahta-f').remove();
    else if (b.dataset.tf === 'yukari') { const fs = b.closest('.tahta-f'); if (fs.previousElementSibling) fs.parentNode.insertBefore(fs, fs.previousElementSibling); }
    else if (b.dataset.tf === 'tahtasil') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; return; }
      try { await F.deleteDoc(F.doc(db, 'tahtalar', f.dataset.id)); toast('Tahta silindi'); closeSheet(); } catch (x) { toast('Silinemedi'); }
    }
  });
  document.addEventListener('submit', e => { if (e.target.id === 'f-tahta') { e.preventDefault(); kaydet(e.target); } });
  document.addEventListener('input', e => { if (e.target.id === 'tahta-ara') { ara = e.target.value; render(); } });
  onEvents(ev => {
    const m = new Map();
    ev.filter(e => e.k === 'U').sort((a, b) => a.date.localeCompare(b.date)).forEach(e => { const k = konuId(e.s, e.topic); if (!m.has(k)) m.set(k, { k, s: e.s, topic: e.topic }); });
    KONULAR = [...m.values()].sort((a, b) => SINIF_SIRA.indexOf(a.s) - SINIF_SIRA.indexOf(b.s));
    haber();
  });
  onState(s => {
    if (ready && (s.approved || s.hoca) && !unsub) unsub = F.onSnapshot(F.collection(db, 'tahtalar'), q => { TAHTALAR = q.docs.map(d => ({ id: d.id, ...d.data() })); haber(); }, () => { });
    if (!s.approved && !s.hoca && unsub) { unsub(); unsub = null; TAHTALAR = []; }
    render();
  });
}
