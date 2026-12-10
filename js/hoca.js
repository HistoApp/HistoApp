// Öğretim üyesi ekranı (#hoca, "Derslerim"): hocanın programdaki teorik dersleri ve uygulamaları.
// Hoca kendi hesabıyla girer; yönetici kaydını onaylarken programdaki adını (users/<uid>.hocaAdi) seçer.
// Uygulamalarda anlatıcı, okçu ve bağlı tahta da görünür. Yönetici aynı ekranı istediği hoca için önizleyebilir.
import { $, esc, state, onState } from './util.js';
import { isoGun, gunEkle, pazartesi } from './labortak.js';
import { hocaninMi, dersleriBirlestir, hocaAdlari, adlariAyir } from './hocaortak.js';
import { anlaticiKaydi, okcuKaydi, onAnlaticiDegis } from './anlatici.js';
import { tahtaOnerisi, onTahtaDegis } from './tahta.js';

const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const tarihAdi = iso => { const [y, m, d] = iso.split('-').map(Number); return `${GUN[new Date(y, m - 1, d).getDay()]}, ${d} ${AY[m - 1]}`; };
const kisaTarih = iso => { const [, m, d] = iso.split('-').map(Number); return `${d} ${AY[m - 1]}`; };

let EV = [], gorunum = 'yakin', onizleme = '';
try { onizleme = localStorage.getItem('hp-hoca-onizleme') || ''; } catch (e) { }

const hocaAdi = () => state.hoca ? (state.profile?.hocaAdi || '') : onizleme;

function haftaBasligi(pzt, buPzt) {
  if (pzt === buPzt) return 'Bu hafta';
  if (pzt === gunEkle(buPzt, 7)) return 'Gelecek hafta';
  return `${kisaTarih(pzt)} – ${kisaTarih(gunEkle(pzt, 4))}`;
}

function dersKarti(d) {
  const anl = d.k === 'U' ? anlaticiKaydi(d.s, d.topic) : null, okc = d.k === 'U' ? okcuKaydi(d.s, d.topic) : null;
  const tahtalar = d.k === 'U' ? tahtaOnerisi(d.s, d.topic).bagli : [];
  const birlikte = adlariAyir(d.who).filter(x => !hocaninMi({ k: 'T', who: x }, hocaAdi()));
  return `<div class="card hd-kart" style="max-width:none">
    <div class="hd-ust"><span class="hd-saat">${esc(d.t || '')}${d.e ? '–' + esc(d.e) : ''}</span>
      <span class="hd-tur ${d.k}">${d.k === 'U' ? 'Uygulama' : 'Teorik'}</span><span class="note">${esc(d.s)}${d.gruplar.length ? ' · ' + (d.gruplar.length > 1 ? 'Gruplar ' : 'Grup ') + esc(d.gruplar.join(', ')) : ''}${d.yer ? ' · ' + esc(d.yer) : ''}</span></div>
    <b>${esc(d.topic || 'Konu henüz belirlenmedi')}</b>
    ${birlikte.length ? `<span class="note">Birlikte: ${esc(birlikte.join(', '))}</span>` : ''}
    ${d.k === 'U' ? `<span class="hd-kim">🎤 Anlatıcı: <b>${esc(anl?.ad || '—')}</b> · 👉 Okçu: <b>${esc(okc?.ad || '—')}</b></span>` : ''}
    ${tahtalar.length ? `<div>${tahtalar.map(t => `<button class="btn sec kucuk" data-tahta-ac="${esc(t.id)}">📋 Tahta: ${esc(t.baslik)}</button>`).join(' ')}</div>` : ''}
  </div>`;
}

function render() {
  const el = $('#v-hoca'); if (!el || (!state.hoca && !state.admin)) return;
  const ad = hocaAdi(), bugun = isoGun(new Date()), buPzt = pazartesi(bugun);
  const adlar = hocaAdlari(EV);
  const secici = state.admin && !state.hoca ? `<div class="card" style="max-width:none"><label>Önizleme (yönetici): hangi hocanın ekranı?
    <select id="hd-onizle"><option value="">Seç…</option>${adlar.map(a => `<option${a === ad ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
    <p class="note">Öğretim üyeleri bu ekranı kendi hesaplarıyla görür. Hesabı onaylarken Yönetim → Kişiler → Öğretim üyeleri'nden programdaki adını seç.</p></div>` : '';
  if (!ad) {
    el.innerHTML = secici + (state.hoca ? `<div class="card"><h3>Hoş geldiniz, ${esc(state.profile?.ad || '')}</h3>
      <p>Hesabınız onaylandı. Bir yönetici adınızı ders programıyla eşleştirdiğinde dersleriniz burada görünecek.</p></div>` : '');
    return;
  }
  const benim = EV.filter(e => hocaninMi(e, ad));
  const dersler = dersleriBirlestir(benim);
  const gelecek = dersler.filter(d => d.date >= bugun), gecmis = dersler.filter(d => d.date < bugun).reverse();
  const buHafta = dersler.filter(d => pazartesi(d.date) === buPzt);
  const say = k => dersler.filter(d => d.k === k).length;
  const liste = gorunum === 'gecmis' ? gecmis : gelecek;
  let html = '', sonHafta = '', sonGun = '';
  for (const d of liste) {
    const pzt = pazartesi(d.date);
    if (gorunum !== 'gecmis' && pzt !== sonHafta) { sonHafta = pzt; html += `<h3 class="tahta-grup">${esc(haftaBasligi(pzt, buPzt))}</h3>`; }
    if (d.date !== sonGun) { sonGun = d.date; html += `<div class="hd-gun${d.date === bugun ? ' hd-bugun' : ''}">${d.date === bugun ? 'Bugün · ' : ''}${esc(tarihAdi(d.date))}</div>`; }
    html += dersKarti(d);
  }
  el.innerHTML = secici + `<div class="card" style="max-width:none">
      <h3 style="margin-bottom:4px">${esc(state.hoca ? 'Hocam, dersleriniz' : ad)}</h3>
      <p class="note" style="margin:0">Programda <b>${esc(ad)}</b> adıyla geçen teorik dersler ve uygulamalar.</p>
      <div class="hd-ozet"><span><b>${buHafta.length}</b>bu hafta</span><span><b>${gelecek.length}</b>kalan</span><span><b>${say('T')}</b>teorik</span><span><b>${say('U')}</b>uygulama</span></div>
    </div>
    <div class="chips" role="group" aria-label="Görünüm">
      <button class="chip" data-hdg="yakin" aria-pressed="${gorunum !== 'gecmis'}">Yaklaşan</button>
      <button class="chip" data-hdg="gecmis" aria-pressed="${gorunum === 'gecmis'}">Geçmiş</button>
    </div>
    ${html || `<p class="note">${gorunum === 'gecmis' ? 'Geçmiş ders yok.' : 'Programda yaklaşan dersiniz görünmüyor.'}</p>`}`;
}

export function initHoca(onEvents) {
  onEvents(ev => { EV = ev; render(); });
  onState(() => render());
  onAnlaticiDegis(render);
  onTahtaDegis(render);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hdg]'); if (!b) return;
    gorunum = b.dataset.hdg; render();
  });
  document.addEventListener('change', e => {
    if (e.target.id !== 'hd-onizle') return;
    onizleme = e.target.value; try { localStorage.setItem('hp-hoca-onizleme', onizleme); } catch (x) { }
    render();
  });
}

