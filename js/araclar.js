// Araçlar: seminer sırası, sınav kâğıtları, gözetmenlik ve kura tek ekranda
import { $, esc, state, onState } from './util.js';
import { gozetmenliSinav, kanonik, atananlar, gruplar, gozetmenFormu, onGozetmenDegis, oturumMetni } from './gozetmen.js';

let olaylar = [], acik = false;
const bugun = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const tr = iso => iso.split('-').reverse().join('.');

// Çizgi simgeler (alt menüdekilerle aynı tarz); --ar kartın rengi
const S = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const KARTLAR = [
  { h: '#tahta', renk: 'var(--uyg)', ikon: S('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 8h6M7 11h10M12 16v4M8 20h8"/>'), ad: 'Uygulama tahtaları', ac: 'Preparat no · organ · görülecek yapılar' },
  { h: '#sinav', renk: 'var(--sem)', ikon: S('<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8.5 13l2 2 4-4"/>'), ad: 'Sınav arşivi', ac: 'Yaptığımız sınavlar ve sorulan sorular' },
  { h: '#quiz', renk: 'var(--d2)', ikon: S('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'), ad: 'Günün preparatı', ac: 'Yakından uzağa preparat tahmin oyunu' },
  { h: '#seminer', renk: 'var(--teo)', ikon: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>'), ad: 'Seminer sırası', ac: 'Salı seminerleri, kaydırma ve yer değiştirme' },
  { h: '#kagit', renk: 'var(--dis)', ikon: S('<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 12.5h6M9 16h4"/>'), ad: 'Sınav kâğıtları', ac: 'Sorular, cevap anahtarı, preparat listesi' },
  { h: '#lab', renk: 'var(--disu)', ikon: S('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>'), ad: 'Lab ve mutfak sorumluları', ac: 'Her hafta iki kişi; senin haftaların' },
  { h: '#kura', renk: 'var(--d1)', ikon: S('<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>'), ad: 'Kura', ac: 'Kişi seç, sırala ya da görevlere dağıt' }
];

function render() {
  const el = $('#v-araclar'); if (!el) return;
  const ben = state.user?.uid, b = bugun();
  const gorulen = new Set();
  const sinavlar = olaylar.filter(e => e.date >= b && gozetmenliSinav(e)).sort((x, y) => (x.date + x.t).localeCompare(y.date + y.t))
    .filter(e => { const k = kanonik(e.id); if (gorulen.has(k)) return false; gorulen.add(k); return true; }).slice(0, 6);
  el.innerHTML = `<div class="arac-grid">${KARTLAR.map(k => `<a class="arac-k" href="${k.h}" style="--ar:${k.renk}"><span class="arac-i">${k.ikon}</span><span><b>${k.ad}</b><small>${k.ac}</small></span></a>`).join('')}</div>
    ${state.approved ? `<details class="card arac-ac" style="max-width:none"${acik ? ' open' : ''}><summary><h3 style="margin:0">Sınav gözetmenliği</h3><span class="note" style="margin:0 0 0 auto">${sinavlar.length ? sinavlar.length + ' yaklaşan sınav' : 'yaklaşan yok'}</span></summary>
      ${sinavlar.length ? `<div class="list">${sinavlar.map(e => {
        const at = atananlar(e.id), kap = gruplar(e.id).reduce((t, g) => t + g.kap, 0), benim = at.some(a => a.uid === ben);
        return `<div class="li"><span><span class="nm">${esc(tr(e.date))} · ${esc(e.s)}</span><br><span class="note">${esc(oturumMetni(e.id))} · ${at.length}/${kap} gözetmen${benim ? ' · sen de varsın' : ''}</span></span>
          <button class="btn sec" data-gzac="${esc(e.id)}">${benim || at.length >= kap ? 'Gör' : 'Gözetmen ol'}</button></div>`;
      }).join('')}</div>` : '<p class="note">Yaklaşan uygulama sınavı yok.</p>'}
    </details>` : ''}`;
}

export function initAraclar(onEventsFn) {
  const el = $('#v-araclar'); if (!el) return;
  onEventsFn(ev => { olaylar = ev.filter(e => e.id); render(); });
  el.addEventListener('toggle', e => { if (e.target.matches?.('.arac-ac')) acik = e.target.open; }, true);
  el.addEventListener('click', e => { const b = e.target.closest('[data-gzac]'); if (b) gozetmenFormu(b.dataset.gzac); });
  onGozetmenDegis(render);
  onState(render);
}
