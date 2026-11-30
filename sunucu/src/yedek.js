// Yedek için dışa aktarım: sayfa sayfa (her istekte en fazla 400 belge), çözmeden olduğu gibi.
// Biçim eski yedeklerle aynıdır: belgeler { "koleksiyon/belge": veri }; ayrıca giriş bilgileri (PIN özetleri).
// PIN özetleri sunucudaki gizli biber olmadan işe yaramaz.
const SAYFA = 400;
export async function disaAktar(env, sonra) {
  const q = await env.DB.prepare('SELECT yol, veri FROM belgeler WHERE silindi = 0 AND yol > ? ORDER BY yol LIMIT ?').bind(sonra, SAYFA).all();
  const belgeler = q.results.map(r => `${JSON.stringify(r.yol)}:${r.veri}`).join(',');
  const son = q.results.length === SAYFA ? q.results.at(-1).yol : null;
  let hesaplar = '[]';
  if (!sonra) {
    const h = await env.DB.prepare('SELECT uid, ad_anahtar, pin_ozet, tuz, olusturma FROM hesaplar').all();
    hesaplar = JSON.stringify(h.results);
  }
  return `{"surum":2,"zaman":${JSON.stringify(new Date().toISOString())},"sonraki":${JSON.stringify(son)},"hesaplar":${hesaplar},"belgeler":{${belgeler}}}`;
}
