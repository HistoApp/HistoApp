// Seminer sırası ekranı: her Salı 09:30. Sınav olan ya da "seminer yok" denen Salılar atlanır;
// yönetici bir haftayı boş geçince, birini sıradan çıkarınca ya da araya boşluk kapatınca
// sonraki seminerler bir sonraki uygun Salıya kendiliğinden kayar.
import { $, esc, state, onState, toast, sheet, closeSheet } from './util.js';
import { ready, db, F } from './veri.js';
import { onEvents, konuFormu, bosKonu, gunNotu, onOzelGun } from './takvim.js';

const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const gunEkle = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const kisa = s => { const d = parse(s); return `${d.getDate()} ${AY[d.getMonth()]}`; };
const tamTarih = s => s.split('-').reverse().join('.');
const bugun = () => iso(new Date());
const sonrakiSali = s => { const d = parse(s); d.setDate(d.getDate() + ((2 - d.getDay() + 7) % 7)); return iso(d); };
// Listenin başladığı Salı: bugün Salıysa bugün, değilse gelecek Salı
const buSali = () => sonrakiSali(bugun());
const pzt = s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };

let seminerler = [], sinavGunleri = new Map(), atla = {}, kayan = {}, zorla = {}, users = [];
const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const gunAdi = s => GUN[parse(s).getDay()];
const saliMi = s => parse(s).getDay() === 2;
// Ayar belgesi: atla (seminer yok), kayan (kaydırılanlar), zorla (sınav/tatil olsa da seminer yapılacak Salılar)
export const zorlaMi = g => !!zorla[g];
const ayarYaz = (yeni = {}) => F.setDoc(F.doc(db, 'config', 'seminer'), { atla, kayan, zorla, ...yeni });
let degistir = null, gecmisAcik = false, unsub = null;

const sinavMi = g => sinavGunleri.has(g);
// Tatile denk gelen Salı (ör. bayramın 1. günü) da sınav günü gibi atlanır
const tatil = g => gunNotu(g).find(x => x.tur === 'tatil');
const uygun = g => !atla[g] && (!!zorla[g] || (!sinavMi(g) && !tatil(g)));

// fromDate'ten (dahil) başlayarak uygun Salıları sırayla verir
function uygunSalilar(fromDate, adet) {
  const out = []; let g = sonrakiSali(fromDate);
  for (let i = 0; out.length < adet && i < 400; i++, g = gunEkle(g, 7)) if (uygun(g)) out.push(g);
  return out;
}

const sonrakiUygun = g => uygunSalilar(gunEkle(g, 1), 1)[0];
async function uygula(tasima) {
  if (!tasima.length) return 0;
  const b = F.writeBatch(db);
  tasima.forEach(([e, g]) => b.update(F.doc(db, 'events', e.id), { date: g }));
  await b.commit();
  return tasima.length;
}
// İleri kaydırma: g günündeki seminer bir sonraki uygun Salıya geçer; orası doluysa oradaki de
// bir sonrakine itilir… İlk boş uygun Salıda zincir durur, boşluktan sonraki seminerlere dokunulmaz.
function ileriPlan(g) {
  const tasima = [], tasinan = new Set();
  let cur = seminerler.find(e => e.date === g);
  let hedef = cur && sonrakiUygun(g);
  while (cur && hedef) {
    tasima.push([cur, hedef]); tasinan.add(cur.id);
    cur = seminerler.find(e => e.date === hedef && !tasinan.has(e.id));
    hedef = cur && sonrakiUygun(hedef);
  }
  return tasima;
}
// Geri çekme: f günü boşaldı; hemen sonraki uygun Salıdaki seminer buraya gelir, onun yeri boşalır…
// Arada boş bir uygun Salı varsa zincir orada durur.
function geriPlan(f, haric = null) {
  const tasima = [];
  for (let i = 0; i < 200; i++) {
    const n = sonrakiUygun(f), e = seminerler.find(x => x.date === n && x.id !== haric);
    if (!e) break;
    tasima.push([e, f]); f = n;
  }
  return tasima;
}

function satirlar() {
  const bas = buSali(), son = seminerler.length ? seminerler[seminerler.length - 1].date : bas;
  const out = [];
  for (let g = bas; g <= son; g = gunEkle(g, 7)) {
    const sem = seminerler.filter(e => e.date === g);
    if (sem.length) sem.forEach(e => out.push({ g, tur: 'sem', e, zorla: !!zorla[g] && (sinavMi(g) || !!tatil(g)), cakisma: zorla[g] ? '' : sinavMi(g) ? 'Bu Salı histoloji sınavı var' : tatil(g) ? `Bu Salı tatil (${tatil(g).ad})` : atla[g] ? `Bu Salı seminer yok olarak işaretli${atla[g] !== true ? ' (' + atla[g] + ')' : ''}` : '' }));
    else if (sinavMi(g)) out.push({ g, tur: 'sinav', neden: sinavGunleri.get(g) });
    else if (tatil(g)) out.push({ g, tur: 'tatil', neden: tatil(g).ad });
    else if (atla[g]) out.push({ g, tur: 'atla', neden: atla[g] === true ? '' : atla[g] });
    else out.push({ g, tur: 'bos' });
  }
  // Salı dışındaki günlere eklenen seminerler (sıradan bağımsız, kaydırmadan etkilenmez)
  seminerler.filter(e => e.date >= bas && !saliMi(e.date)).forEach(e => out.push({ g: e.date, tur: 'sem', e, ek: true }));
  return out.sort((a, b) => a.g.localeCompare(b.g));
}

function semKart(r) {
  const e = r.e, ben = state.user && e.uid === state.user.uid, gecti = e.date < bugun();
  const fark = Math.round((pzt(e.date) - pzt(bugun())) / 864e5 / 7);
  const etiket = gecti ? '' : fark === 0 ? '<span class="pill wait">Bu hafta</span>' : fark === 1 ? '<span class="pill">Gelecek hafta</span>' : '';
  const danisman = (e.note || '').replace(/^Danışman:\s*/i, '');
  const adminBtn = state.admin && !gecti ? (degistir
    ? (degistir === e.id ? '<button class="btn sec" data-sx="vazgec">Vazgeç</button>' : `<button class="btn" data-sx="takas" data-id="${esc(e.id)}">Bununla yer değiştir</button>`)
    : `<details class="diger"><summary>Düzenle</summary><div class="diger-ic">
        <button class="btn sec" data-sx="atla" data-g="${esc(e.date)}">Bu hafta seminer yok</button>
        <button class="btn sec" data-sx="degistir" data-id="${esc(e.id)}">Yer değiştir</button>
        <button class="btn del" data-sx="cikar" data-id="${esc(e.id)}">Sıradan çıkar</button></div></details>`) : '';
  const surukle = state.admin && !gecti && !r.ek && !degistir && saliMi(e.date);
  return `<div class="sem-k${ben ? ' ben' : ''}${gecti ? ' gecti' : ''}${degistir === e.id ? ' secili' : ''}${surukle ? ' surukle' : ''}" data-hedef="${surukle ? esc(e.date) : ''}" data-semid="${esc(e.id)}">
    ${surukle ? '<button class="tutamac" type="button" aria-label="Tutup sürükle" title="Tutup başka bir sıraya sürükle">⠿</button>' : ''}
    <div class="sem-t"><b>${esc(kisa(e.date))}</b><span>${esc(gunAdi(e.date))}${e.t && e.t !== '09:30' ? ' ' + esc(e.t) : ''}</span></div>
    <div class="sem-ic">
      ${r.ek ? '<div class="note">Ek seminer · sıradan bağımsız</div>' : ''}
      ${r.zorla ? `<div class="note">${sinavMi(e.date) ? 'Sınav günü' : 'Tatil'} olmasına rağmen seminer var${state.admin && !gecti ? ` · <button class="linkbtn" data-sx="zorlageri" data-g="${esc(e.date)}">Geri al</button>` : ''}</div>` : ''}
      <div class="nm">${esc(e.who || 'Belirlenmedi')} ${ben ? '<span class="pill">Sen</span>' : ''} ${etiket}</div>
      <div class="${bosKonu(e.topic) ? 'mute' : ''}">${bosKonu(e.topic) ? 'Konu henüz yazılmadı' : esc(e.topic)}</div>
      ${danisman ? `<div class="note">Danışman: ${esc(danisman)}</div>` : ''}
      ${r.cakisma ? `<div class="warn">⚠️ ${esc(r.cakisma)}${state.admin ? ` <button class="linkbtn" data-sx="kaydir" data-g="${esc(e.date)}">Sonrakileri kaydır</button>` : ''}</div>` : ''}
      ${ben && !gecti ? `<button class="btn sec" style="margin-top:6px" data-sx="konu" data-id="${esc(e.id)}">${bosKonu(e.topic) ? 'Konunu yaz' : 'Konunu düzenle'}</button>` : ''}
    </div>
    <div class="sem-a">${adminBtn}</div>
  </div>`;
}

function render() {
  const el = $('#v-seminer'); if (!el) return;
  const s = satirlar(), gecmis = seminerler.filter(e => e.date < buSali()).reverse();
  el.innerHTML = `
    <p class="note" style="margin:4px 0 12px">Seminerler her Salı 09:30'da. Histoloji sınavı olan, tatile denk gelen ya da "seminer yok" denen Salılar atlanır, sonraki seminerler gerektiği kadar kayar; arada boş Salı varsa kayma orada durur. Gerekirse sınav ya da tatil Salısında yine de seminer yapılabilir, başka bir güne de ek seminer eklenebilir.${state.admin ? ' Sırayı değiştirmek için seminerin solundaki ⠿ tutamacından tutup başka bir seminerin ya da boş bir Salının üstüne bırak.' : ''}${state.admin ? '' : ' Değişiklik için yöneticiye yaz.'}</p>
    ${degistir ? '<div class="banner">Yer değiştireceğin seminere dokun.</div>' : ''}
    <div class="sem-liste">${s.map(r => r.tur === 'sem' ? semKart(r)
      : `<div class="sem-k bosluk"${r.tur === 'bos' && state.admin && r.g >= bugun() ? ` data-bos="${esc(r.g)}"` : ''}><div class="sem-t"><b>${esc(kisa(r.g))}</b><span>Salı</span></div>
          <div class="sem-ic">${r.tur === 'sinav' ? `📝 Histoloji sınavı · seminer yok` : r.tur === 'tatil' ? `🗓️ ${esc(r.neden)} · seminer yok` : r.tur === 'atla' ? `Seminer yok${r.neden ? ' · ' + esc(r.neden) : ''}` : 'Boş'}</div>
          <div class="sem-a">${state.admin && r.g >= bugun() && !degistir ? (r.tur === 'atla' ? `<button class="linkbtn" data-sx="geri" data-g="${esc(r.g)}">Geri al</button>` : r.tur === 'sinav' || r.tur === 'tatil' ? `<button class="linkbtn" data-sx="zorla" data-g="${esc(r.g)}">Yine de seminer yap</button>` : r.tur === 'bos' ? `<button class="linkbtn" data-sx="cek" data-g="${esc(r.g)}">Sonrakileri buraya çek</button>` : '') : ''}</div></div>`).join('') || '<p class="note">Yaklaşan seminer yok.</p>'}</div>
    ${state.admin && !degistir ? '<button class="btn" data-sx="ekle" style="margin-top:12px">+ Seminer ekle</button>' : ''}
    ${gecmis.length ? `<button class="linkbtn" data-sx="gecmis" style="display:block;margin-top:8px">${gecmisAcik ? 'Geçmiş seminerleri gizle' : `Geçmiş seminerler (${gecmis.length})`}</button>
      ${gecmisAcik ? `<div class="sem-liste">${gecmis.map(e => semKart({ e })).join('')}</div>` : ''}` : ''}`;
}

function atlaFormu(g) {
  sheet(`<div class="sh"><div><div class="date">${esc(tamTarih(g))} Salı</div><h3>Bu hafta seminer yok</h3></div><button class="x" type="button" aria-label="Kapat">×</button></div>
  <form id="af">
    <label for="a-neden">Neden (isteğe bağlı)</label>
    <input id="a-neden" maxlength="60" placeholder="Resmi tatil, kongre…">
    <p class="note">Bu Salı boş geçilir ve bu haftanın semineri bir sonraki uygun Salıya kayar. Arkadaki seminerler sadece gerektiği kadar kayar: arada boş bir Salı varsa kayma orada durur.</p>
    <div class="acts"><button class="btn" type="submit">Kaydır</button><button class="btn sec" data-close type="button">Vazgeç</button></div>
  </form>`);
  $('#af').addEventListener('submit', async e => {
    e.preventDefault();
    const neden = $('#a-neden').value.trim();
    try {
      const yeni = { ...atla, [g]: neden || true };
      const eski = atla; atla = yeni;
      const plan = ileriPlan(g);
      atla = eski;
      await ayarYaz({ atla: yeni, kayan: { ...kayan, [g]: plan.map(([e]) => e.id) } });
      atla = yeni;
      const n = await uygula(plan); closeSheet(); toast(n ? `${n} seminer bir hafta kaydı` : 'Bu Salı boş geçildi');
    } catch (x) { console.error(x); toast('Kaydedilemedi'); }
  });
}

function ekleFormu() {
  const son = seminerler.filter(e => e.date >= bugun()).pop();
  const tarih = uygunSalilar(son ? gunEkle(son.date, 1) : bugun(), 1)[0];
  sheet(`<div class="sh"><div><h3>Seminer ekle</h3></div><button class="x" type="button" aria-label="Kapat">×</button></div>
  <form id="ef">
    <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:8px">
      <div><label for="e-tarih">Tarih</label><input id="e-tarih" type="date" required value="${esc(tarih)}"></div>
      <div><label for="e-saat">Saat</label><input id="e-saat" type="time" required value="09:30"></div>
    </div>
    <p class="note" id="e-tnot" style="margin-top:2px">Sıranın sonundaki ilk uygun Salı.</p>
    <label for="e-kisi">Sunacak kişi</label>
    <select id="e-kisi"><option value="">Listeden seç…</option>${users.filter(u => u.onayli && u.rol !== 'hoca').sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(u => `<option value="${esc(u.id)}">${esc(u.ad)}</option>`).join('')}<option value="-">Uygulamada kayıtlı değil</option></select>
    <div id="e-ad-k" class="hide"><label for="e-ad">Ad soyad</label><input id="e-ad" maxlength="60"></div>
    <label for="e-dan">Danışman</label><input id="e-dan" maxlength="60" placeholder="Prof. Dr. …">
    <label for="e-konu">Konu (isteğe bağlı)</label><input id="e-konu" maxlength="200">
    <p class="err" id="e-msg"></p>
    <div class="acts"><button class="btn" type="submit">Ekle</button><button class="btn sec" data-close type="button">Vazgeç</button></div>
  </form>`);
  $('#e-kisi').addEventListener('change', e => $('#e-ad-k').classList.toggle('hide', e.target.value !== '-'));
  $('#e-tarih').addEventListener('input', e => {
    const g = e.target.value; if (!g) return;
    $('#e-tnot').textContent = !saliMi(g) ? `${gunAdi(g)} günü: sıradan bağımsız ek seminer olarak eklenir, kaydırmalardan etkilenmez.`
      : seminerler.some(x => x.date === g) ? 'Bu Salıda zaten bir seminer var; ikisi aynı güne yazılır.'
      : sinavMi(g) || tatil(g) ? `Bu Salı ${sinavMi(g) ? 'sınav' : 'tatil'} günü; yine de seminer yapılacak olarak işaretlenir.`
      : atla[g] ? 'Bu Salı "seminer yok" olarak işaretli; işaret kaldırılır.' : 'Sıradaki bir Salı.';
  });
  $('#ef').addEventListener('submit', async e => {
    e.preventDefault();
    const sec = $('#e-kisi').value, u = users.find(x => x.id === sec);
    const who = u ? u.ad : $('#e-ad').value.trim();
    if (!who) { $('#e-msg').textContent = 'Sunacak kişiyi seç.'; return; }
    const dan = $('#e-dan').value.trim(), topic = $('#e-konu').value.trim();
    const gun = $('#e-tarih').value, saat = $('#e-saat').value || '09:30';
    if (!gun) { $('#e-msg').textContent = 'Tarih seç.'; return; }
    const ev = { s: 'Seminer', c: 'seminer', k: 'M', date: gun, t: saat, who, topic: topic || 'Konu henüz belirlenmedi' };
    if (dan) ev.note = 'Danışman: ' + dan;
    if (u) ev.uid = u.id;
    try {
      if (saliMi(gun) && (sinavMi(gun) || tatil(gun) || atla[gun])) {
        const yA = { ...atla }; delete yA[gun];
        await ayarYaz({ atla: yA, zorla: sinavMi(gun) || tatil(gun) ? { ...zorla, [gun]: true } : zorla });
      }
      await F.addDoc(F.collection(db, 'events'), ev); closeSheet(); toast(`${tamTarih(gun)} ${gunAdi(gun)} tarihine eklendi`);
    }
    catch (x) { console.error(x); $('#e-msg').textContent = 'Eklenemedi.'; }
  });
}

async function onClick(ev) {
  const b = ev.target.closest('[data-sx]'); if (!b) return;
  const x = b.dataset.sx, e = seminerler.find(s => s.id === b.dataset.id), g = b.dataset.g;
  try {
    if (x === 'gecmis') { gecmisAcik = !gecmisAcik; render(); }
    else if (x === 'konu') konuFormu(e);
    else if (x === 'ekle') ekleFormu();
    else if (x === 'atla') atlaFormu(g);
    else if (x === 'degistir') { degistir = e.id; render(); }
    else if (x === 'vazgec') { degistir = null; render(); }
    else if (x === 'takas') {
      const a = seminerler.find(s => s.id === degistir), alan = ['who', 'uid', 'topic', 'note'];
      const al = s => Object.fromEntries(alan.map(k => [k, s[k] ?? F.deleteField()]));
      const b2 = F.writeBatch(db);
      b2.update(F.doc(db, 'events', a.id), al(e)); b2.update(F.doc(db, 'events', e.id), al(a));
      await b2.commit(); degistir = null; toast(`${a.who} ↔ ${e.who} yer değiştirdi`); render();
    }
    else if (x === 'cikar') {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin? Sonrakiler öne kayar'; return; }
      const plan = uygun(e.date) ? geriPlan(e.date, e.id) : [];
      await F.deleteDoc(F.doc(db, 'events', e.id));
      const n = await uygula(plan); toast(`Sıradan çıkarıldı${n ? `, ${n} seminer öne kaydı` : ''}`);
    }
    else if (x === 'geri') {
      const yeni = { ...atla }; delete yeni[g];
      const yk = { ...kayan }; const ids = yk[g]; delete yk[g];
      atla = yeni;
      // Kaydırılırken hangi seminerlerin kaydığı biliniyorsa sadece onları birer uygun Salı geri al
      let plan;
      if (Array.isArray(ids)) {
        plan = []; let bos = g;
        for (const id of ids) { const e = seminerler.find(x => x.id === id); if (!e) break; plan.push([e, bos]); bos = e.date; }
      } else plan = geriPlan(g);
      await ayarYaz({ atla: yeni, kayan: yk });
      const n = await uygula(plan); toast(`Geri alındı${n ? `, ${n} seminer öne kaydı` : ''}`);
    }
    else if (x === 'zorla') {
      // Sınav/tatil Salısı yine de seminer günü olur; sonraki seminerler buraya doğru çekilir
      zorla = { ...zorla, [g]: true }; await ayarYaz();
      const n = await uygula(geriPlan(g)); toast(`Bu Salı seminer yapılacak${n ? `, ${n} seminer öne kaydı` : ''}`);
    }
    else if (x === 'zorlageri') {
      const plan = (() => { const y = { ...zorla }; delete y[g]; const eski = zorla; zorla = y; const p = ileriPlan(g); zorla = eski; return p; })();
      zorla = { ...zorla }; delete zorla[g]; await ayarYaz();
      const n = await uygula(plan); toast(`Geri alındı${n ? `, ${n} seminer kaydı` : ''}`);
    }
    else if (x === 'cek') { const n = await uygula(geriPlan(g)); toast(`${n} seminer öne kaydı`); }
    else if (x === 'kaydir') { const n = await uygula(ileriPlan(g)); toast(`${n} seminer kaydırıldı`); }
  } catch (err) { console.error(err); toast('İşlem yapılamadı'); }
}

// ---- Sürükle-bırak (yönetici): bir seminer kartını tutamacından tutup başka bir seminerin üstüne bırak ----
// Seminerin üstüne bırakınca sıra yeniden dizilir (aradakiler birer basamak kayar, tarihler aynı kalır);
// boş bir Salıya bırakınca seminer doğrudan o güne taşınır.
function yenidenDiz(id, hedefTarih) {
  const sira = seminerler.filter(e => e.date >= bugun() && saliMi(e.date)).sort((a, b) => a.date.localeCompare(b.date));
  const tarihler = sira.map(e => e.date);
  const i = sira.findIndex(e => e.id === id), j = sira.findIndex(e => e.date === hedefTarih);
  if (i < 0 || j < 0 || i === j) return [];
  const yeni = sira.slice(); const [x] = yeni.splice(i, 1); yeni.splice(j, 0, x);
  return yeni.map((e, k) => [e, tarihler[k]]).filter(([e, g]) => e.date !== g);
}
function surukleBaslat(ev, kart) {
  ev.preventDefault();
  const id = kart.dataset.semid, r0 = kart.getBoundingClientRect();
  const hayalet = kart.cloneNode(true); hayalet.classList.add('hayalet');
  Object.assign(hayalet.style, { width: r0.width + 'px', left: r0.left + 'px', top: r0.top + 'px' });
  document.body.appendChild(hayalet); kart.classList.add('kaynak');
  const dy0 = ev.clientY - r0.top; let hedef = null, sonY = ev.clientY, kaydir = 0;
  const bul = y => {
    hayalet.style.display = 'none'; const el = document.elementFromPoint(r0.left + r0.width / 2, y); hayalet.style.display = '';
    return el?.closest('[data-hedef]:not(.kaynak), [data-bos]');
  };
  const isaretle = h => { if (hedef === h) return; hedef?.classList.remove('hedef'); hedef = h; hedef?.classList.add('hedef'); };
  const hareket = e => {
    sonY = e.clientY; hayalet.style.top = (e.clientY - dy0) + 'px'; isaretle(bul(e.clientY));
    kaydir = e.clientY < 80 ? -12 : e.clientY > innerHeight - 110 ? 12 : 0;
  };
  const dongu = setInterval(() => { if (kaydir) { scrollBy(0, kaydir); isaretle(bul(sonY)); } }, 16);
  const bitir = async () => {
    clearInterval(dongu); removeEventListener('pointermove', hareket); removeEventListener('pointerup', bitir); removeEventListener('pointercancel', bitir);
    hayalet.remove(); kart.classList.remove('kaynak'); const h = hedef; isaretle(null);
    if (!h) return;
    const e = seminerler.find(x => x.id === id); if (!e) return;
    try {
      if (h.dataset.bos) { await uygula([[e, h.dataset.bos]]); toast(`${e.who} → ${tamTarih(h.dataset.bos)}`); }
      else { const n = await uygula(yenidenDiz(id, h.dataset.hedef)); if (n) toast(`${e.who} ${tamTarih(h.dataset.hedef)} tarihine alındı, ${n - 1} seminer kaydı`); }
    } catch (x) { console.error(x); toast('Taşınamadı'); }
  };
  addEventListener('pointermove', hareket); addEventListener('pointerup', bitir); addEventListener('pointercancel', bitir);
}

export function initSeminer() {
  $('#v-seminer').addEventListener('pointerdown', e => { const t = e.target.closest('.tutamac'); if (t) surukleBaslat(e, t.closest('.sem-k')); });
  onOzelGun(() => render());
  onEvents(ev => {
    seminerler = ev.filter(e => e.k === 'M').sort((a, b) => (a.date + (a.t || '')).localeCompare(b.date + (b.t || '')));
    sinavGunleri = new Map(ev.filter(e => e.k === 'S').map(e => [e.date, e.topic]));
    render();
  });
  $('#v-seminer').addEventListener('click', onClick);
  onState(s => {
    if (ready && s.approved && !unsub) {
      const u1 = F.onSnapshot(F.doc(db, 'config', 'seminer'), q => { atla = q.exists() ? (q.data().atla || {}) : {}; kayan = q.exists() ? (q.data().kayan || {}) : {}; zorla = q.exists() ? (q.data().zorla || {}) : {}; render(); }, () => { });
      const u2 = F.onSnapshot(F.collection(db, 'users'), q => { users = q.docs.map(d => ({ id: d.id, ...d.data() })); }, () => { });
      unsub = () => { u1(); u2(); };
    }
    if (!s.approved && unsub) { unsub(); unsub = null; atla = {}; zorla = {}; }
    if (!$('#v-seminer').contains(document.activeElement)) render();
  });
}
