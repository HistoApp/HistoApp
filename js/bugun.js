// "Bugün" kartı: takvimin en üstünde kişinin bugünkü ve bir sonraki iş günündeki işleri.
// Anlatıcılık, sınav gözetmenliği, seminer (1 hafta içinde) ve uygulama katılım sorusu tek yerde.
import { $, esc, state, onState, toast, konuId, oturumDurumu, oturumCevabi } from './util.js';
import { ready, db, F } from './veri.js';
import { anlaticiKaydi, okcuKaydi, onAnlaticiDegis } from './anlatici.js';
import { gozetmenliSinav, kanonik, atananlar, gruplar, onGozetmenDegis, oturumMetni, gozetmenFormu } from './gozetmen.js';
import { konuFormu, bosKonu, filtredeMi } from './takvim.js';
import { dersleriBirlestir } from './hocaortak.js';
import { labHaftasi, mutfakHaftasi, benVarim, ortaklar, adlar, haftaMetni, onLabDegis } from './lab.js';
import { pazartesi, gunEkle } from './labortak.js';

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// Bugün ve bir sonraki iş günü (Cuma'dan sonra Pazartesi)
function gunler() {
  const b = new Date(), s = new Date(b); s.setDate(b.getDate() + 1);
  while (s.getDay() === 0 || s.getDay() === 6) s.setDate(s.getDate() + 1);
  return [iso(b), iso(s)];
}
const gunAdi = g => { const [b, s] = gunler(); if (g === b) return 'Bugün'; const d = parse(g); const yarin = new Date(); yarin.setDate(yarin.getDate() + 1); return g === iso(yarin) ? 'Yarın' : GUN[d.getDay()]; };

let EV = [], katilim = null, katGun = null, unsubK = null, bgOturumlar = [];

function katilimDinle(gun) {
  if (gun === katGun) return;
  if (unsubK) { unsubK(); unsubK = null; }
  katGun = gun; katilim = null;
  if (!gun || !ready || !state.approved) return;
  unsubK = F.onSnapshot(F.doc(db, 'katilim', gun, 'kisiler', state.user.uid), d => { katilim = d.exists() ? d.data() : {}; render(); }, () => { });
}

const KIND = { T: 'Teorik', U: 'Uygulama', S: 'Sınav', M: 'Seminer' };
const kcls = e => e.k === 'M' ? 'kM' : e.k === 'S' ? 'kS' : e.c === 'dis' ? (e.k === 'U' ? 'kDU' : 'kD') : 'k' + e.k;
const dk = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + m; };
const sure = n => n < 60 ? `${n} dk` : `${Math.floor(n / 60)} sa${n % 60 ? ' ' + (n % 60) + ' dk' : ''}`;

// Bugünün dersleri: saat sırasıyla tek satırlık çizelge; biten soluk, süren vurgulu, sıradakinde geri sayım
function cizelge(bg) {
  const simdi = new Date(), n = simdi.getHours() * 60 + simdi.getMinutes();
  const bugunku = dersleriBirlestir(EV.filter(e => e.date === bg && filtredeMi(e)));
  let siradaVar = false;
  const satirlar = bugunku.map(d => {
    const bas = dk(d.t), bit = d.e ? dk(d.e) : bas + 45;
    let durum = '', rozet = '';
    if (n >= bit) durum = 'gecti';
    else if (n >= bas) { durum = 'simdi'; rozet = `<span class="zc-r simdi">Şimdi · ${sure(bit - n)} kaldı</span> `; }
    else if (!siradaVar) { siradaVar = true; durum = 'sira'; rozet = `<span class="zc-r">${sure(bas - n)} sonra</span> `; }
    if (durum === 'simdi') siradaVar = true;
    return `<a class="zc ${kcls(d)} ${durum}" href="#takvim" data-zc="${esc(d.date)}"><span class="zc-t">${esc(d.t || '')}</span><i aria-hidden="true"></i>
      <span class="zc-m"><span class="zc-u">${rozet}${esc(d.s)} · ${KIND[d.k] || ''}${d.gruplar.length ? ' · ' + esc(d.gruplar.join(', ')) : ''}</span><span class="zc-k">${esc(d.topic || '')}</span></span></a>`;
  });
  return { html: satirlar.join(''), kaldi: siradaVar, var: bugunku.length > 0 };
}
// Bugün dersi kalmadıysa bir sonraki iş gününün ilk dersi
function sonraki(bg) {
  const e = EV.filter(x => x.date > bg && filtredeMi(x)).sort((a, b) => (a.date + (a.t || '')).localeCompare(b.date + (b.t || '')))[0];
  if (!e) return '';
  return `<p class="bg-sonra">Sıradaki: <b>${esc(gunAdi(e.date))} ${esc(e.t || '')}</b> · ${esc(e.s)} ${KIND[e.k] || ''} · ${esc(e.topic || '')}</p>`;
}

function render() {
  const el = $('#bugun'); if (!el) return;
  if (!ready || !state.approved || !state.user) { el.innerHTML = ''; return; }
  const ben = state.user.uid, [bg, sg] = gunler(), yakin = [bg, sg];
  const satir = [];
  // Anlatıcılık
  const anl = new Map();
  EV.filter(e => e.k === 'U' && yakin.includes(e.date) && anlaticiKaydi(e.s, e.topic)?.uid === ben).forEach(e => {
    const k = e.date + konuId(e.s, e.topic); if (!anl.has(k)) anl.set(k, []); anl.get(k).push(e);
  });
  [...anl.values()].forEach(ots => { const e = ots[0]; satir.push({ g: e.date, t: e.t, html: `🔬 <b>${gunAdi(e.date)} ${esc(e.t)}</b> anlatıcısın · ${esc(e.topic)}<span class="note"> · ${esc(e.s)}${ots.some(o => o.g) ? ' · ' + esc(ots.map(o => o.g).filter(Boolean).join(', ')) : ''}</span>` }); });
  // Okçuluk (mikroskopta okla gösterme)
  const okc = new Map();
  EV.filter(e => e.k === 'U' && yakin.includes(e.date) && okcuKaydi(e.s, e.topic)?.uid === ben).forEach(e => {
    const k = e.date + konuId(e.s, e.topic); if (!okc.has(k)) okc.set(k, []); okc.get(k).push(e);
  });
  [...okc.values()].forEach(ots => { const e = ots[0]; satir.push({ g: e.date, t: e.t, html: `👉 <b>${gunAdi(e.date)} ${esc(e.t)}</b> okçusun · ${esc(e.topic)}<span class="note"> · ${esc(e.s)}${anlaticiKaydi(e.s, e.topic)?.ad ? ' · anlatıcı ' + esc(anlaticiKaydi(e.s, e.topic).ad) : ''}</span>` }); });
  // Sınav gözetmenliği
  const gorulen = new Set();
  EV.filter(e => gozetmenliSinav(e) && yakin.includes(e.date)).forEach(e => {
    const k = kanonik(e.id); if (gorulen.has(k)) return; gorulen.add(k);
    const a = atananlar(k).find(x => x.uid === ben); if (!a) return;
    const h = gruplar(k)[a.grup]?.hoca;
    satir.push({ g: e.date, t: e.t, html: `📝 <b>${gunAdi(e.date)} ${esc(oturumMetni(k))}</b> sınav gözetmenliği${h ? ' · ' + esc(h) + ' grubu' : ''} <button class="linkbtn" data-bgz="${esc(k)}">Ayrıntı</button>` });
  });
  // Seminer: 1 hafta içinde
  const hafta = iso(new Date(Date.now() + 7 * 864e5));
  EV.filter(e => e.k === 'M' && e.uid === ben && e.date >= bg && e.date <= hafta).forEach(e => {
    satir.push({ g: e.date, t: e.t, html: `🎤 <b>${gunAdi(e.date)} ${esc(e.t)}</b> seminerin var${bosKonu(e.topic) ? ' · <span class="warn">konunu henüz yazmadın</span>' : ' · ' + esc(e.topic)} <button class="linkbtn" data-bkonu="${esc(e.id)}">${bosKonu(e.topic) ? 'Konunu yaz' : 'Düzenle'}</button>` });
  });
  // Laboratuvar sorumluluğu: bu hafta; perşembe ve cumadan itibaren gelecek hafta da
  const buPzt = pazartesi(bg), labBu = labHaftasi(buPzt), labSonra = labHaftasi(gunEkle(buPzt, 7));
  const ortak = h => { const o = ortaklar(h); return o.length ? ' · ortağın ' + o.map(esc).join(', ') : ''; };
  if (benVarim(labBu)) satir.push({ g: bg, t: '00:00', html: `🧪 <b>Bu hafta</b> laboratuvar sorumlususun${ortak(labBu)}` });
  if (new Date().getDay() >= 4 && benVarim(labSonra)) satir.push({ g: sg, t: '00:00', html: `🧪 <b>Gelecek hafta</b> (${esc(haftaMetni(labSonra.id))}) laboratuvar sorumlususun${ortak(labSonra)}` });
  const mutBu = mutfakHaftasi(buPzt), mutSonra = mutfakHaftasi(gunEkle(buPzt, 7));
  if (benVarim(mutBu)) satir.push({ g: bg, t: '00:00', html: `🍳 <b>Bu hafta</b> mutfak sorumlususun${ortak(mutBu)}` });
  if (new Date().getDay() >= 4 && benVarim(mutSonra)) satir.push({ g: sg, t: '00:00', html: `🍳 <b>Gelecek hafta</b> (${esc(haftaMetni(mutSonra.id))}) mutfak sorumlususun${ortak(mutSonra)}` });
  satir.sort((a, b) => (a.g + a.t).localeCompare(b.g + b.t));
  // Uygulama katılım sorusu: bir sonraki iş gününde uygulama varsa
  const uyg = EV.filter(e => e.k === 'U' && e.date === sg);
  katilimDinle(uyg.length ? sg : null);
  let soru = '';
  const otl = [...new Map(uyg.map(e => [konuId(e.s, e.topic), { k: konuId(e.s, e.topic), s: e.s, topic: e.topic }])).values()];
  bgOturumlar = otl.map(o => o.k);
  if (otl.length > 1 && state.profile?.masa) {
    soru = `<div class="bg-soru" style="display:block"><span>🔬 <b>${gunAdi(sg)}</b> ${otl.length} uygulama var. Hangilerine katılacaksın? <span class="note">Masa ${esc(katilim?.masa ?? state.profile.masa)}</span></span>
      ${otl.map(o => { const d = oturumDurumu(katilim, o.k); return `<div class="bg-ot"><span><b>${esc(o.s)}</b> · ${esc(o.topic)}</span><span class="acts"><button class="btn${d === 'evet' ? '' : ' sec'} kucuk" data-bkat="evet" data-bot="${esc(o.k)}">${d === 'evet' ? '✓ ' : ''}Katılacağım</button><button class="btn${d === 'hayir' ? '' : ' sec'} kucuk" data-bkat="hayir" data-bot="${esc(o.k)}">${d === 'hayir' ? '✓ ' : ''}Katılmayacağım</button></span></div>`; }).join('')}</div>`;
  } else if (uyg.length && state.profile?.masa) {
    const d = katilim?.durum;
    soru = `<div class="bg-soru"><span>🔬 <b>${gunAdi(sg)}</b> uygulama var (${[...new Set(uyg.map(e => e.s))].map(esc).join(', ')}). Katılacak mısın? <span class="note">Masa ${esc(katilim?.masa ?? state.profile.masa)}</span></span>
      <span class="acts"><button class="btn${d === 'evet' ? '' : ' sec'} kucuk" data-bkat="evet">${d === 'evet' ? '✓ ' : ''}Katılacağım</button><button class="btn${d === 'hayir' ? '' : ' sec'} kucuk" data-bkat="hayir">${d === 'hayir' ? '✓ ' : ''}Katılmayacağım</button></span></div>`;
  }
  // Bu hafta seminer (herkes için bilgi)
  const sem = EV.find(e => e.k === 'M' && e.uid !== ben && e.date >= bg && e.date <= iso(new Date(Date.now() + 6 * 864e5)));
  const cz = cizelge(bg), haftaSonu = [0, 6].includes(new Date().getDay());
  el.innerHTML = `<div class="bugun">
    <div class="bg-bas"><h3>${GUN[new Date().getDay()]}, ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}</h3>${state.profile?.masa ? `<span class="pill">Masa ${esc(state.profile.masa)}</span>` : '<a class="pill wait" href="#profil">Masanı seç</a>'}</div>
    ${cz.var ? `<div class="cizelge">${cz.html}</div>` : `<p class="note" style="margin:6px 0 0">${haftaSonu ? 'Hafta sonu, ders yok.' : 'Bugün histoloji dersi yok.'}</p>`}
    ${cz.kaldi ? '' : sonraki(bg)}
    <div class="bg-gorev">
      <div class="bg-alt">Görevlerin</div>
      ${satir.length ? `<ul>${satir.map(s => `<li>${s.html}</li>`).join('')}</ul>` : `<p class="note" style="margin:2px 0 0">${GUN[parse(sg).getDay()]} gününe kadar sana ait bir görev yok.</p>`}
    </div>
    ${soru}
    ${labBu && !benVarim(labBu) ? `<p class="note" style="margin:6px 0 0">🧪 Bu hafta laboratuvar: ${esc(adlar(labBu))}</p>` : ''}
    ${mutBu && !benVarim(mutBu) ? `<p class="note" style="margin:6px 0 0">🍳 Bu hafta mutfak: ${esc(adlar(mutBu))}</p>` : ''}
    ${sem ? `<p class="note" style="margin:6px 0 0">🎤 ${gunAdi(sem.date)} ${esc(sem.t)} seminer: ${esc(sem.who || '')}${bosKonu(sem.topic) ? '' : ' · ' + esc(sem.topic)}</p>` : ''}
  </div>`;
}

export function initBugun(onEventsFn) {
  const el = $('#bugun'); if (!el) return;
  onEventsFn(ev => { EV = ev; render(); });
  onAnlaticiDegis(render); onGozetmenDegis(render); onLabDegis(render); onState(render);
  setInterval(() => { if (!document.hidden) render(); }, 60000);
  el.addEventListener('click', async e => {
    const zc = e.target.closest('[data-zc]');
    if (zc) { e.preventDefault(); const g = document.querySelector('.day.is-today'); if (g) g.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
    const gz = e.target.closest('[data-bgz]'); if (gz) return gozetmenFormu(gz.dataset.bgz);
    const kn = e.target.closest('[data-bkonu]'); if (kn) { const ev = EV.find(x => x.id === kn.dataset.bkonu); if (ev) konuFormu(ev); return; }
    const kt = e.target.closest('[data-bkat]'); if (!kt || !katGun) return;
    try {
      const veri = kt.dataset.bot ? oturumCevabi(katilim, kt.dataset.bot, kt.dataset.bkat, bgOturumlar)
        : { durum: kt.dataset.bkat, masa: kt.dataset.bkat === 'hayir' ? null : (katilim?.masa ?? null) };
      await F.setDoc(F.doc(db, 'katilim', katGun, 'kisiler', state.user.uid), { ...veri, t: F.serverTimestamp() });
      toast(kt.dataset.bkat === 'evet' ? 'Katılacağın kaydedildi' : 'Katılmayacağın kaydedildi');
    } catch (x) { console.error(x); toast('Kaydedilemedi'); }
  });
}
