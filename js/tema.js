// Histolojik boya temaları: uygulamanın ana renkleri seçilen boyanın renklerinden gelir.
export const TEMALAR = [
  { k: 'he', ad: 'H&E', aciklama: 'hematoksilen moru, eozin pembesi', renk: ['#3a2c86', '#c8326b'], band: '#3a2c86' },
  { k: 'masson', ad: 'Masson trikrom', aciklama: 'kollajen mavisi, kas kırmızısı', renk: ['#1f5fa8', '#c62828'], band: '#173a6b' },
  { k: 'pas', ad: 'PAS', aciklama: 'magenta, hematoksilen zemin', renk: ['#b0167a', '#3b3f8f'], band: '#7a0f57' },
  { k: 'toluidin', ad: 'Toluidin mavisi', aciklama: 'ortokromazi ve metakromazi', renk: ['#1d4e9e', '#8e3aa8'], band: '#163c7a' },
  { k: 'gumus', ad: 'Gümüşleme', aciklama: 'siyah lifler, altın zemin', renk: ['#2b2118', '#b7791f'], band: '#2b2118' },
  { k: 'giemsa', ad: 'Giemsa', aciklama: 'mor çekirdek, pembe sitoplazma', renk: ['#5b2a86', '#d0476b'], band: '#4a1f73' },
  { k: 'vangieson', ad: 'Van Gieson', aciklama: 'kollajen kırmızısı, kas sarısı', renk: ['#a8241c', '#c98a0a'], band: '#5a1410' },
  { k: 'alcian', ad: 'Alcian mavisi', aciklama: 'turkuaz müsin, kırmızı çekirdek', renk: ['#0e6e8c', '#c2185b'], band: '#0b4a5e' },
  { k: 'perls', ad: 'Prusya mavisi', aciklama: 'Perls: mavi demir, pembe zemin', renk: ['#1a3fa8', '#d14a72'], band: '#10266b' },
  { k: 'ihk', ad: 'İHK (DAB)', aciklama: 'immünohistokimya: DAB kahvesi, hematoksilen mavisi', renk: ['#7a4a1e', '#2f5fa8'], band: '#3e2614' },
  { k: 'sirius', ad: 'Sirius red', aciklama: 'kırmızı kollajen; polarizede yeşil-turuncu', renk: ['#b3123a', '#4f7a12'], band: '#2a0610' },
  { k: 'goldner', ad: 'Goldner trikrom', aciklama: 'yeşil kollajen, kırmızı kas', renk: ['#2e7d32', '#c62828'], band: '#1b4d1f' },
  { k: 'floresan', ad: 'Floresan', aciklama: 'immünofloresan: DAPI mavisi, FITC yeşili', renk: ['#3949ab', '#1f9e5a'], band: '#0d0f24' },
  // Süreli temalar: yalnızca bas–bit arasında listelenir; süre bitince seçili olan H&E'ye döner
  ...[
    { k: 'kokboya', ad: 'Kökboya', aciklama: 'Rubia tinctorum: alizarin kırmızısı', renk: ['#9e1f2a', '#c86a2e'], band: '#4a0f14' },
    { k: 'karamuk', ad: 'Karamuk', aciklama: 'Berberis: berberin sarısı, meyve kırmızısı', renk: ['#7a5c00', '#b0203f'], band: '#4a3800' },
    { k: 'civitotu', ad: 'Çivit otu', aciklama: 'Isatis tinctoria: çivit mavisi', renk: ['#1f3a8a', '#3f7d5a'], band: '#121d45' },
    { k: 'sumak', ad: 'Sumak', aciklama: 'Rhus coriaria: bordo, tanen kahvesi', renk: ['#7b1e3a', '#8a6a3a'], band: '#3a0d1c' }
  ].map(t => ({ ...t, ozel: { bas: '2026-12-21', bit: '2026-12-27', etiket: 'Bu haftaya özel · doğal boyalar' } }))
];
const bugunIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const temaAcik = t => !!t && (!t.ozel || (bugunIso() >= t.ozel.bas && bugunIso() <= t.ozel.bit));
export const GORUNUMLER = [['', 'Otomatik'], ['light', 'Açık'], ['dark', 'Koyu']];

export const seciliTema = () => { let k = 'he'; try { k = localStorage.getItem('hp-boya') || 'he'; } catch (e) { } return temaAcik(TEMALAR.find(t => t.k === k)) ? k : 'he'; };
export const seciliGorunum = () => { try { return localStorage.getItem('hp-gorunum') || ''; } catch (e) { return ''; } };

export function temaUygula(k = seciliTema(), g = seciliGorunum()) {
  const h = document.documentElement;
  if (k && k !== 'he') h.dataset.boya = k; else delete h.dataset.boya;
  if (g) h.dataset.theme = g; else delete h.dataset.theme;
  try { k && k !== 'he' ? localStorage.setItem('hp-boya', k) : localStorage.removeItem('hp-boya'); g ? localStorage.setItem('hp-gorunum', g) : localStorage.removeItem('hp-gorunum'); } catch (e) { }
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = (TEMALAR.find(t => t.k === k) || TEMALAR[0]).band;
}

const temaDugmesi = t => `<button type="button" class="tema-b" data-tema="${t.k}" aria-pressed="${seciliTema() === t.k}"><i style="background:linear-gradient(135deg,${t.renk[0]} 0 50%,${t.renk[1]} 50% 100%)"></i><span>${t.ad}<small>${t.aciklama}</small></span></button>`;
export const temaKarti = () => `<div class="card" id="c-tema"><h3>Tema</h3>
  <p class="note">Uygulamanın renkleri bir histolojik boyadan gelir. Seçim bu cihazda saklanır.</p>
  ${(() => { const oz = TEMALAR.filter(t => t.ozel && temaAcik(t)); return oz.length ? `<p class="tema-ozel">✨ ${oz[0].ozel.etiket} <span class="note">(${Number(oz[0].ozel.bit.slice(8))} ${['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][Number(oz[0].ozel.bit.slice(5, 7)) - 1]}'a kadar)</span></p>
  <div class="temalar" style="margin-bottom:12px">${oz.map(t => temaDugmesi(t)).join('')}</div>` : ''; })()}
  <div class="temalar">${TEMALAR.filter(t => !t.ozel).map(t => `<button type="button" class="tema-b" data-tema="${t.k}" aria-pressed="${seciliTema() === t.k}"><i style="background:linear-gradient(135deg,${t.renk[0]} 0 50%,${t.renk[1]} 50% 100%)"></i><span>${t.ad}<small>${t.aciklama}</small></span></button>`).join('')}</div>
  <div class="chips" role="group" aria-label="Görünüm">${GORUNUMLER.map(([k, ad]) => `<button type="button" class="chip" data-gorunum="${k}" aria-pressed="${seciliGorunum() === k}">${ad}</button>`).join('')}</div>
</div>`;

// Tıklamaları belge düzeyinde yakalar; kart hangi ekranda olursa olsun çalışır
export function initTema() {
  temaUygula();
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tema]'), g = e.target.closest('[data-gorunum]');
    if (!t && !g) return;
    temaUygula(t ? t.dataset.tema : seciliTema(), g ? g.dataset.gorunum : seciliGorunum());
    document.querySelectorAll('[data-tema]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === seciliTema()));
    document.querySelectorAll('[data-gorunum]').forEach(b => b.setAttribute('aria-pressed', b.dataset.gorunum === seciliGorunum()));
  });
}
