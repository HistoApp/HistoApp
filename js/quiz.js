// Günün preparatı: yakından uzağa preparat tahmin oyunu. Durum ve cevap kontrolü sunucuda.
import { $, esc, state, onState, toast } from './util.js';
import { hesap } from './veri.js';
import { sanalPreparatlar, sanalHtml } from './sanalmikroskop.js';

// Tahmin kutusunun önerileri (cevap bunlardan biri olmalı; sunucu eş anlamlıları da kabul eder)
export const ORGANLAR = [
  'Akciğer', 'Aort', 'Appendiks', 'Beyin', 'Beyincik', 'Böbrek', 'Böbreküstü bezi', 'Bronş', 'Dalak', 'Deri', 'Deri (ince)', 'Deri (kalın)', 'Kıllı deri',
  'Dil', 'Dudak', 'Duodenum', 'Duktus deferens', 'Düz kas', 'Elastik kıkırdak', 'Epididimis', 'Fibröz kıkırdak', 'Gevşek bağ dokusu',
  'Hipofiz', 'Hiyalin kıkırdak', 'İleum', 'İnce bağırsak', 'Jejunum', 'Kalın bağırsak', 'Kalp', 'Karaciğer', 'Kemik', 'Kemik iliği',
  'Kan yayması', 'Larinks', 'Lenf düğümü', 'Medulla spinalis', 'Meme', 'Mesane', 'Mide', 'Ovaryum', 'Özofagus', 'Pankreas', 'Paratiroid',
  'Parotis', 'Periferik sinir', 'Plasenta', 'Prostat', 'Rektum', 'Safra kesesi', 'Serviks', 'Spinal gangliyon', 'Sublingual bez',
  'Submandibular bez', 'Tendon', 'Testis', 'Timus', 'Tiroid', 'Tonsilla palatina', 'Trakea', 'Tuba uterina', 'Umbilikal kord',
  'Tükürük bezi', 'Uterus', 'Üreter', 'Vajina', 'Vena cava', 'Vezikula seminalis', 'Yağ dokusu', 'Çizgili kas', 'Göz', 'Kornea', 'Retina'
];

let d = null, bekliyor = false, secili = null, donem = 'hafta', gun = '', arsivAcik = false; // secili: gösterilen kademe (0 = en yakın)
const KADEME_AD = ['En yakın', 'Yakın', 'Orta', 'Tüm kesit'];

async function yukle(g = gun) {
  if (!state.approved) return;
  try { d = await hesap.quiz(g); gun = d.gecmis ? d.gun : ''; secili = null; render(); }
  catch (e) { console.error(e); $('#v-quiz').innerHTML = '<p class="note">Günün preparatı yüklenemedi. Bağlantını kontrol edip tekrar dene.</p>'; }
}

const kare = t => t.d ? '🟩' : t.s ? '🟨' : '🟥';
const kareler = x => x.tahminler.map(kare).join('') + '⬜'.repeat(Math.max(0, x.kademe - x.tahminler.length));

function render() {
  const el = $('#v-quiz'); if (!el) return;
  if (!d) { el.innerHTML = '<p class="note">Yükleniyor…</p>'; return; }
  if (d.yok) { el.innerHTML = '<div class="card"><h3>🔬 Günün preparatı</h3><p class="note">Henüz soru eklenmemiş.</p></div>'; return; }
  const i = secili ?? d.gorseller.length - 1, st = d.istatistik || {};
  const tahminler = d.tahminler.map((t, k) => `<li class="${t.d ? 'qt-dogru' : t.s ? 'qt-sistem' : ''}">${t.d ? '✅' : t.s ? '🟨' : '❌'} <b>${esc(t.t || 'Pas')}</b> <span class="note">${k + 1}. kademe${t.s ? ' · sistem doğru!' : ''}</span></li>`).join('');
  const sari = !d.bitti && d.tahminler.some(t => t.s);
  const sanal = d.bitti ? sanalPreparatlar(d.cevap, d.boya) : [];
  el.innerHTML = `${d.gecmis ? `<button class="linkbtn" data-qbugun style="margin-bottom:8px">← Bugünün preparatına dön</button>` : ''}
    <div class="card quiz" style="max-width:640px">
    <div class="quiz-bas"><h3>🔬 ${d.gecmis ? `Preparat #${d.no}` : `Günün preparatı #${d.no}`}</h3><span class="note">${d.gecmis ? esc(tarihAdi(d.gun)) : st.seri ? `🔥 ${st.seri} gün seri` : ''}</span></div>
    ${d.gecmis ? '<p class="note" style="margin:-4px 0 8px">Geçmiş günlerin oyunları skor tablosuna ve seriye sayılmaz.</p>' : ''}
    <div class="quiz-gorsel"><img src="${esc(d.gorseller[i])}" alt="Preparat, ${esc(KADEME_AD[i])} görünüm"><span class="quiz-etiket">${i + 1}/${d.kademe} · ${esc(KADEME_AD[i])}</span></div>
    <div class="quiz-kademe">${Array.from({ length: d.kademe }, (_, k) => k < d.gorseller.length
      ? `<button class="qk${k === i ? ' on' : ''}" data-qk="${k}" aria-label="${k + 1}. kademe"><img src="${esc(d.gorseller[k])}" alt=""></button>`
      : `<span class="qk kapali">🔒</span>`).join('')}</div>
    ${tahminler ? `<ul class="plain quiz-tahmin">${tahminler}</ul>` : ''}
    ${d.bitti ? `<div class="quiz-sonuc ${d.dogru ? 'iyi' : ''}">
        <p style="font-size:18px;margin:0 0 4px">${d.dogru ? `🎉 ${d.tahminler.length}. kademede bildin!` : '😔 Bu sefer olmadı.'}</p>
        <p style="margin:0">Cevap: <b>${esc(d.cevap)}</b>${d.boya ? ` <span class="note">· ${esc(d.boya)}</span>` : ''}</p>
        ${d.aciklama ? `<p class="note" style="margin:6px 0 0">${esc(d.aciklama)}</p>` : ''}
        <p style="margin:10px 0 0;font-size:20px;letter-spacing:2px">${kareler(d)}</p>
        <button class="btn sec" id="q-paylas" style="margin-top:8px">Sonucu kopyala</button>
        ${(() => { const n = d.gecmis && (d.istatistik?.arsiv || []).find(x => !x.bitti && x.gun !== d.gun); return n ? `<button class="btn" data-qgun="${n.gun}" style="margin-top:8px">Sıradaki oynanmamış gün → #${n.no}</button>` : ''; })()}
      </div>
      ${d.siralama?.length ? `<h4 style="margin:14px 0 6px">Bugün</h4><ol class="quiz-sira">${d.siralama.map(s => `<li>${esc(s.ad)}${s.gec ? ' <span class="note">(sonradan)</span>' : ''} <span class="kareler">${s.kareler ? s.kareler.replace(/y/g, '🟩').replace(/s/g, '🟨').replace(/k/g, '🟥') : (s.dogru ? '✅' : '❌')}</span></li>`).join('')}</ol>` : ''}
      ${sanal.length ? `<h4 style="margin:14px 0 4px">Sanal mikroskopta incele</h4>${sanalHtml(sanal, esc)}` : ''}
      <p class="note" style="margin-top:12px">${st.oynanan ? `${st.oynanan} oyun · ${st.bilinen} doğru · ` : ''}${d.gecmis ? '' : 'Yeni preparat yarın.'}</p>`
    : `<form id="q-form" class="quiz-form" autocomplete="off">
        <input id="q-in" list="q-liste" class="${sari ? 'sari' : ''}" placeholder="${sari ? 'Sistem doğru! Başka organ?' : 'Hangi organ / doku?'}" aria-label="Tahminin" ${bekliyor ? 'disabled' : ''}>
        <datalist id="q-liste">${ORGANLAR.map(o => `<option value="${esc(o)}">`).join('')}</datalist>
        <button class="btn" ${bekliyor ? 'disabled' : ''}>Tahmin et</button>
        <button type="button" class="btn sec" id="q-pas" ${bekliyor ? 'disabled' : ''}>Bilmiyorum, uzaklaştır</button>
      </form>
      <p class="note">${d.kademe - d.tahminler.length} hakkın kaldı. Her yanlış tahminde görüntü bir kademe uzaklaşır.</p>`}
    ${d.gecmis ? '' : skorHtml()}
    ${arsivHtml()}
    ${d.bitti && d.kaynak ? `<p class="note quiz-kaynak">Görüntü: <a href="${esc(d.kaynak.url)}" target="_blank" rel="noopener noreferrer">${esc(d.kaynak.ad)}</a>${d.kaynak.yazar ? ', ' + esc(d.kaynak.yazar) : ''} · ${d.kaynak.lisansUrl ? `<a href="${esc(d.kaynak.lisansUrl)}" target="_blank" rel="noopener noreferrer">${esc(d.kaynak.lisans)}</a>` : esc(d.kaynak.lisans || '')} · kırpılarak kullanıldı</p>` : ''}
  </div>`;
}

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const tarihAdi = g => { const [, m, x] = g.split('-').map(Number); return `${x} ${AY[m - 1]}`; };
const kareMetni = k => k.replace(/y/g, '🟩').replace(/s/g, '🟨').replace(/k/g, '🟥');
// Geçmiş günler: oynanmamışlar önce, sonra oynananlar (sonuç kareleriyle)
function arsivHtml() {
  const l = (d.istatistik?.arsiv || []).filter(x => x.gun !== d.gun);
  if (!l.length) return '';
  const kalan = l.filter(x => !x.bitti).length;
  return `<div class="q-arsiv"><button class="linkbtn" data-qarsiv>${arsivAcik ? '▾' : '▸'} Geçmiş günler <span class="note">(${kalan ? kalan + ' oynanmamış' : 'hepsi oynandı'})</span></button>
    ${arsivAcik ? `<div class="q-gunler">${l.map(x => `<button class="q-gun${x.bitti ? (x.dogru ? ' iyi' : ' kotu') : ''}" data-qgun="${x.gun}">
      <b>#${x.no}</b><span class="note">${esc(tarihAdi(x.gun))}</span><span>${x.bitti ? kareMetni(x.kareler) : x.yarim ? '▶ devam et' : '▶ oyna'}</span></button>`).join('')}</div>` : ''}</div>`;
}

const DONEM = { hafta: 'Bu hafta', ay: 'Bu ay', genel: 'Genel' };
function skorHtml() {
  const sk = d.skor; if (!sk) return '';
  const l = sk[donem] || [];
  return `<div class="skor"><div class="skor-bas"><h4>🏆 Skor tablosu</h4><div class="seg">${Object.entries(DONEM).map(([k, a]) => `<button class="${k === donem ? 'on' : ''}" data-donem="${k}">${a}</button>`).join('')}</div></div>
    ${l.length ? `<table class="skor-tablo"><thead><tr><th>#</th><th>Ad</th><th title="Bilinen / oynanan">Doğru</th><th>Puan</th></tr></thead><tbody>${l.map((x, i) => `<tr class="${x.ben ? 'ben' : ''}"><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td>${esc(x.ad)}</td><td>${x.bilinen}/${x.oyun}</td><td><b>${x.puan}</b></td></tr>`).join('')}</tbody></table>`
      : '<p class="note">Bu dönemde henüz biten oyun yok.</p>'}
    <p class="note" style="margin:6px 0 0">1. kademede bilen 4, 2.’de 3, 3.’te 2, 4.’te 1 puan alır.</p></div>`;
}

async function gonder(tahmin) {
  if (bekliyor || !d || d.bitti) return;
  if (tahmin && !ORGANLAR.some(o => o.toLocaleLowerCase('tr') === tahmin.toLocaleLowerCase('tr')) && !confirm(`"${tahmin}" listede yok. Yine de tahmin edilsin mi?`)) return;
  if (tahmin && d.tahminler.some(t => t.t.toLocaleLowerCase('tr') === tahmin.toLocaleLowerCase('tr'))) { toast('Bunu zaten denedin'); return; }
  bekliyor = true; render();
  try { d = await hesap.quizTahmin(tahmin, gun); secili = null; }
  catch (e) { toast(e.message || 'Gönderilemedi'); }
  bekliyor = false; render();
  if (!d.bitti) $('#q-in')?.focus();
}

export function initQuiz() {
  const el = $('#v-quiz'); if (!el) return;
  el.addEventListener('submit', e => { if (e.target.id !== 'q-form') return; e.preventDefault(); const v = $('#q-in').value.trim(); if (v) gonder(v); });
  el.addEventListener('click', async e => {
    const dn = e.target.closest('[data-donem]'); if (dn) { donem = dn.dataset.donem; render(); return; }
    if (e.target.closest('[data-qarsiv]')) { arsivAcik = !arsivAcik; render(); return; }
    const qg = e.target.closest('[data-qgun]'); if (qg) { d = null; render(); await yukle(qg.dataset.qgun); scrollTo(0, 0); return; }
    if (e.target.closest('[data-qbugun]')) { d = null; gun = ''; render(); await yukle(''); return; }
    const k = e.target.closest('[data-qk]'); if (k) { secili = Number(k.dataset.qk); render(); return; }
    if (e.target.closest('#q-pas')) { gonder(''); return; }
    if (e.target.closest('#q-paylas')) {
      const m = `🔬 HistoApp · ${d.gecmis ? 'Geçmiş preparat' : 'Günün preparatı'} #${d.no}\n${kareler(d)} ${d.dogru ? d.tahminler.length + '/' + d.kademe : 'X/' + d.kademe}`;
      try { await navigator.clipboard.writeText(m); toast('Kopyalandı'); } catch (x) { toast(m); }
    }
  });
  // Ekran her açıldığında güncel durum (gün değişmiş olabilir)
  window.addEventListener('hashchange', () => { if (location.hash === '#quiz') { gun = ''; yukle(''); } });
  onState(() => { if (location.hash === '#quiz' && state.approved && !d) yukle(); });
  if (location.hash === '#quiz') yukle();
}
