// Sınav arşivi: Sınav kâğıtları aracında kayıtlı sınavların sorulan soruları ve cevapları (sadece görüntüleme).
// Veri sinavKagitlari koleksiyonundan gelir; düzenleme ve Word'den içe aktarma "Sınav kâğıtları" aracında yapılır.
import { $, esc, state, onState, trLower } from './util.js';
import { ready, db, F } from './veri.js';
import { onEvents } from './takvim.js';
import { gozetmenliSinav } from './gozetmen.js';
import { sinavCoz, cumle } from './sinavcoz.js';
import { sinavKagidiAc, wordIceAktar } from './sinavkagidi.js';

const SINIFLAR = ['Tıp D1', 'Tıp D2', 'Diş D1', 'Diş D2', 'Diş D3'];
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const tarihYaz = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${d} ${AY[m - 1]} ${y}`; };
let KAYIT = {}, OLAY = [], unsub = null, ara = '';
let sinifF = (() => { try { return localStorage.getItem('hp-sinav-sinif') || 'all'; } catch (e) { return 'all'; } })();

const temiz = t => cumle(String(t || '').replace(/__/g, ''));
// Cevap karşılaştırma: büyük/küçük harf, parantez içi ve noktalama farkı önemsiz
const anahtar = c => trLower(String(c || '')).replace(/\(.*?\)/g, '').replace(/[^a-zçğıöşü0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// Kayıtlı kâğıtlar → { id, sinif, ad, tarih, oturumlar: [{ saat, sorular: [{ soru, cevap, puan }] }] }
function sinavlar() {
  return Object.entries(KAYIT).map(([id, k]) => {
    const e = OLAY.find(x => x.id === id), baslik = sinavCoz([k.ust, k.ust2, k.ust3].join('\n'));
    const oturumlar = (k.oturumlar || []).map(o => ({
      saat: String(o.saat || '').replace('.', ':'),
      sorular: (o.sorular || []).flatMap(s => s.altlar?.length
        ? s.altlar.map((a, i) => ({ soru: [s.metin, a.metin].filter(Boolean).map(temiz).join(' · ') || `${i + 1}. bölge`, cevap: temiz(a.cevap), puan: a.puan }))
        : [{ soru: temiz(s.metin), cevap: temiz(s.cevap), puan: s.puan }])
        .filter(x => x.cevap || x.soru)
    })).filter(o => o.sorular.length);
    return {
      id, sinif: e?.s || baslik.sinif || '', tarih: e?.date || k.tarih || '',
      ad: e ? e.topic.replace(/ histoloji uygulama sınavı/i, '') : (k.ad || baslik.kurul || 'Takvim dışı sınav'), oturumlar
    };
  }).filter(s => s.oturumlar.length);
}

function render() {
  const el = $('#v-sinav'); if (!el) return;
  if (!ready || !state.approved) { el.innerHTML = '<div class="banner">Sınav arşivini görmek için onaylı bir hesapla <a href="#profil">giriş yap</a>.</div>'; return; }
  const q = trLower(ara.trim()), hepsi = sinavlar();
  // Aynı sınıfta bir cevabın sorulduğu yerler
  const sorulma = new Map();
  for (const s of hepsi) for (const o of s.oturumlar) for (const x of o.sorular) {
    const a = s.sinif + '|' + anahtar(x.cevap); if (!anahtar(x.cevap)) continue;
    if (!sorulma.has(a)) sorulma.set(a, []); sorulma.get(a).push({ id: s.id, saat: o.saat, tarih: s.tarih });
  }
  const l = hepsi.filter(s => (sinifF === 'all' || s.sinif === sinifF) && (!q || trLower([s.ad, ...s.oturumlar.flatMap(o => o.sorular.flatMap(x => [x.soru, x.cevap]))].join(' ')).includes(q)))
    .sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
  // En çok sorulanlar (seçili sınıfta)
  const say = new Map();
  for (const s of hepsi.filter(s => sinifF === 'all' || s.sinif === sinifF)) for (const o of s.oturumlar) for (const x of o.sorular) { const a = anahtar(x.cevap); if (!a) continue; const v = say.get(a) || { ad: x.cevap, n: 0 }; v.n++; say.set(a, v); }
  const sik = [...say.values()].filter(v => v.n > 1).sort((a, b) => b.n - a.n || a.ad.localeCompare(b.ad, 'tr')).slice(0, 15);
  const odak = document.activeElement?.id === 'snv-ara';
  el.innerHTML = `<div class="card" style="max-width:none">
      <h3>📝 Sınav arşivi</h3>
      <p class="note" style="margin-top:4px">Yaptığımız sınavlarda sorulan sorular ve cevapları. Yalnızca onaylı üyeler görür. Sınavlar <a href="#kagit">Sınav kâğıtları</a> aracında hazırlanır ya da Word'den aktarılır.</p>
      <div class="acts" style="margin-top:8px"><label class="btn" style="cursor:pointer">📥 Word'den ekle<input type="file" id="snv-dosya" accept=".docx" multiple hidden></label></div>
      <input id="snv-ara" type="search" placeholder="Cevap ya da soru ara (ör. bronş)" value="${esc(ara)}" style="margin-top:10px">
    </div>
    <div class="chips" role="group" aria-label="Sınıf">${['all', ...SINIFLAR].map(sn => `<button class="chip" data-ssinif="${sn}" aria-pressed="${sinifF === sn}">${sn === 'all' ? 'Tümü' : sn}</button>`).join('')}</div>
    ${sik.length ? `<details class="card" style="max-width:none"><summary><b>En çok sorulanlar</b> <span class="note">· ${sik.length}</span></summary><p style="margin:8px 0 0">${sik.map(v => `${esc(v.ad)} <span class="note">×${v.n}</span>`).join(' · ')}</p></details>` : ''}
    ${l.map(s => `<div class="card snv" style="max-width:none">
      <div class="tahta-kb"><span><b>${esc(s.ad)}</b><br><span class="note">${esc(s.sinif || '')}${s.tarih ? ' · ' + esc(tarihYaz(s.tarih)) : ''}</span></span>
        <span class="acts"><button class="btn sec" data-snv-ac="${esc(s.id)}">Kâğıdı aç</button></span></div>
      <div class="snv-kagitlar">${s.oturumlar.map(o => `<div class="snv-kagit">
        <div class="snv-kb">${o.saat ? esc(o.saat) + ' oturumu' : 'Kâğıt'} <span class="note">· ${o.sorular.length} soru · ${o.sorular.reduce((t, x) => t + (Number(x.puan) || 0), 0)} puan</span></div>
        <ol>${o.sorular.map(x => {
          const tekrar = (sorulma.get(s.sinif + '|' + anahtar(x.cevap)) || []).filter(v => !(v.id === s.id && v.saat === o.saat));
          const vurgu = q && trLower(x.soru + ' ' + x.cevap).includes(q);
          return `<li${vurgu ? ' class="vurgu"' : ''}><span class="note">${esc(x.soru)}${x.puan ? ` (${esc(x.puan)} p)` : ''}</span><br><b>${esc(x.cevap || '—')}</b>${tekrar.length ? ` <span class="pill" title="${esc(tekrar.map(v => tarihYaz(v.tarih) + (v.saat ? ' ' + v.saat : '')).join(', '))}">${tekrar.length} kez daha soruldu</span>` : ''}</li>`;
        }).join('')}</ol></div>`).join('')}</div></div>`).join('') || `<p class="note">${q ? 'Aramaya uyan sınav yok.' : 'Henüz soruları girilmiş sınav yok.'}</p>`}`;
  if (odak) { const i = $('#snv-ara'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

export function initSinavlar() {
  document.addEventListener('change', e => { if (e.target.id === 'snv-dosya' && e.target.files.length) { wordIceAktar([...e.target.files]); e.target.value = ''; } });
  document.addEventListener('input', e => { if (e.target.id === 'snv-ara') { ara = e.target.value; render(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-snv-ac],[data-ssinif]'); if (!b) return;
    if (b.dataset.snvAc) return sinavKagidiAc(b.dataset.snvAc);
    if (b.dataset.ssinif) { sinifF = b.dataset.ssinif; try { localStorage.setItem('hp-sinav-sinif', sinifF); } catch (x) { } render(); }
  });
  onEvents(ev => { OLAY = ev.filter(e => gozetmenliSinav(e) && e.id); render(); });
  onState(s => {
    if (ready && s.approved && !unsub) unsub = F.onSnapshot(F.collection(db, 'sinavKagitlari'), q => { KAYIT = {}; q.docs.forEach(d => { KAYIT[d.id] = d.data(); }); render(); }, () => { });
    if (!s.approved && unsub) { unsub(); unsub = null; KAYIT = {}; }
    render();
  });
}
