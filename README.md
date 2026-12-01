# HistoApp

Histoloji ve embriyoloji asistanlarının gönüllü olarak geliştirdiği, resmî olmayan bir bölüm içi planlama aracı: ders takvimi, uygulama masaları, seminer sırası, sınav gözetmenliği, sınav kâğıdı, kura ve preparat arşivi.

Uygulama ücretsiz servislerde çalışır ve bir kişiye bağlı değildir:

| Parça | Servis | Ücret |
|---|---|---|
| Site, sunucu, giriş (ad + 6 haneli PIN) | Cloudflare Workers (ücretsiz plan) | Ücretsiz, kart gerekmez |
| Program, arşiv, fotoğraflar | Cloudflare D1 veritabanı | Ücretsiz (500 MB) |
| Bildirimler | Standart Web Push (Apple/Google/Mozilla push sunucuları) | Ücretsiz |
| Kod, yayınlama, haftalık yedek, program kontrolü | GitHub (bu depo ve Actions) | Ücretsiz |

En az iki kişi hem GitHub organizasyonunda hem Cloudflare hesabında yetkili olmalıdır.

---

## Profil ekranı

Her asistan Profil'deki **Görevlerim** kartında masasını görür; kayıt olunca masasını kendisi seçer, gerekirse **Değiştir** ile değiştirir (her masa en fazla 2 kişilik, dolu masalar seçilemez; yönetici Yönetim → Kişiler'den de değiştirebilir). Ayrıca yaklaşan seminerini (konusunu buradan yazabilir) ve anlatıcı olarak atandığı yaklaşan uygulamaları görür.

## Seminer sırası

Alt menüdeki **Seminer** ekranı herkese yaklaşan seminerleri Salı Salı gösterir; histoloji sınavı olan ve "seminer yok" denen Salılar da listede görünür. Sunan kişi kendi seminerine konusunu buradan da yazabilir.

Yöneticiler her seminerin **Düzenle** menüsünden:
- **Bu hafta seminer yok:** O Salı boş geçilir (neden yazılabilir: tatil, kongre…), o haftanın semineri bir sonraki uygun Salıya geçer; orası doluysa oradaki de bir sonrakine itilir. Arada boş bir Salı varsa kayma orada durur, boşluktan sonraki seminerlere dokunulmaz. Boş geçilen Salıdaki **Geri al** sadece o sırada kayan seminerleri eski yerlerine döndürür.
- **Yer değiştir:** İki seminerin sunucuları (konu ve danışmanıyla) yer değiştirir, tarihler aynı kalır.
- **Sıradan çıkar:** Seminer silinir, hemen arkasındaki seminerler öne kayar; arada boş Salı varsa kayma orada durur.
- **+ Sıranın sonuna ekle:** Yeni kişi sıradaki ilk uygun Salıya eklenir.
- Araya boş bir Salı düşmüşse **Sonrakileri buraya çek** sadece o boşluğu kapatır (bir sonraki boşlukta durur).

Programa sonradan bir Salı günü histoloji sınavı eklenirse o Salıdaki seminer uyarıyla gösterilir (Yönetim → Yapılacak'ta da çıkar); **Sonrakileri kaydır** ile düzeltilir. "Seminer yok" Salıları `config/seminer` belgesinde tutulur.

## Preparat arşivi

Her preparat **kod** (ilk numara, ör. 28 = Böbrek) ve **seri** ile tutulur: farklı seriler rakamla (28-1, 28-2…), özel boyalar harfle (33-a Verhoeff…). Birleşik kodlar (8-9 Trakea-Özofagus, 47-48, 50-51, 55-56) kendi başına koddur. Kalite bölümün ölçeğiyle girilir (Çok iyi, İyi, Orta-iyi, Orta, Orta-kötü, Kötü); kırık lam sayısı ayrı alandır. "Sorunlu" filtresi kalitesi kötü ya da kırığı olanları gösterir. Aramaya rakam yazılırsa kod olarak aranır (9 → kod 9'un serileri).

Bölümün preparat listesi (kaynak: Preparat_listesi_2025.docx) arşive aktarılmıştır; `data/preparatlar.json` o listenin kaydıdır.

Preparatlar uygulama konularına bağlıdır (takvimde uygulama kartının altında "Preparatlar: 28 Böbrek · 14…" olarak görünür, dokununca arşiv o kodla açılır). İlk toplu eşleştirmenin kaydı `data/preparat-ders.json`'dadır; tek tek değişiklik preparatın Düzenle → Kullanıldığı uygulamalar kısmından yapılır.

## Sınav gözetmenleri

Histoloji uygulama sınavlarının her oturumunda 4 grup vardır; her grubun bir hocası, her hocanın (varsayılan) 2 gözetmeni olur. Gruplar ve hocaları sabittir: 1. Alpaslan Gökçimen ve Gökçen Gökçe Tepeli, 2. Esra Gökmen Yılmaz, 3. Kemal Ergin, 4. Erkan Gümüş (`js/gozetmen.js` → `VARSAYILAN_HOCALAR`; bir sınav için farklıysa Düzenle'den değiştirilir).
- Aynı gün aynı kurulun iki oturumu (ör. 09:30 ve 13:30) tek sınav sayılır: gözetmen bir kez seçilir ve günün bütün oturumlarında görevlidir.
- Takvimdeki sınav kartında "Gözetmen: 3/8" gibi doluluk görünür. **📝 Gözetmen ol** ile açılan pencerede asistan boş bir gruba yazılır, istersen başka gruba geçer ya da kendini çıkarır (×).
- Yönetici aynı pencerede her grubun **Düzenle** kısmından hoca adını yazar, gözetmen sayısını −/+ ile değiştirir ve **Kişi ekle** ile atama yapar. Listede herkesin bu yıl aldığı gözetmenlik sayısı yazar, en az görev alan en üstte durur.
- Önümüzdeki 3 haftada gözetmeni eksik sınavlar Yönetim → Yapılacak'ta görünür.
- Kişi Profil → Görevlerim'de kendi gözetmenliklerini görür; **1 hafta önce** ve **bir önceki iş günü** hatırlatma bildirimi gelir (Pazartesi sınavları için Cuma).

## Uygulama sınavı kâğıdı

Takvimdeki uygulama sınavı kartında **📄 Sınav kâğıdı** (ya da Yönetim → Program → Sınav kâğıtlarını aç) sınavın kâğıt ekranını açar. Her oturum (ör. 09.30 ve 13.30) için ayrı sorular girilir: soru metni (hazır kalıplardan seçilebilir; daha önce kaydedilmiş kâğıtlardaki sorular da listeye eklenir), puan, cevap ve mikroskoba konacak preparat (arşivden kodla, ör. 9-1). Başlık (dönem, yıl, kurul) ve notlar sınavdan otomatik doldurulur, düzenlenebilir; `__iki alt çizgi__` arasındaki metin altı çizili basılır.
- Bir soru alt sorulara ayrılabilir: **+ A) B) alt soru** (her alt sorunun kendi metni, puanı ve cevabı olur: "1. A) ORGANIN ADINI YAZINIZ … B) OK İLE İŞARETLİ YAPININ …") ya da **+ Numaralı bölge** (öncül cümlesinin altında "1 --- …MİNE… (2 PUAN)" satırları; öncülün sonuna toplam puan yazılır). Soru metninde alt satıra geçilerek çok satırlı öncül yazılabilir.
- Takvimde olmayan sınavlar (ör. Diş bütünleme, final) için **+ Takvimde olmayan bir sınav için kâğıt** ile Tıp ya da Diş başlıklı boş kâğıt açılır; oturum eklenip silinebilir. Başlıktaki "UYGULAMA SINAVI" satırı da düzenlenebilir (ör. BÜTÜNLEME UYGULAMA SINAVI).
- **Öğrenci kâğıdını aç** ve **Cevap anahtarını aç** kâğıdı indirmeden ayrı bir sayfada gösterir (her oturum ayrı sayfa, cevaplar kırmızı); sayfanın üstündeki **Yazdır** ile yazdırılır. Word dosyası gerekirse altındaki bağlantılarla iner.
- Altta oturum oturum **mikroskoplara konacak preparatlar** listesi çıkar.
- Kâğıtlar `sinavKagitlari` koleksiyonunda tutulur, sadece onaylı üyeler görür; haftalık yedeğe girer.

## Kura

Araçlar → **Kura** (onaylı üyelere) kura ekranını açar. Üç tür kura var:
- **Kişi seç:** seçilenler arasından istenen sayıda kişi.
- **Sırala:** herkesi rastgele sıraya dizer (ör. nöbet ya da seminer sırası).
- **Görevlere dağıt:** her satıra bir görev yazılır, her göreve istenen sayıda kişi düşer.

Katılanlar üye listesinden işaretlenir; listede olmayan adlar da eklenebilir. Kura tarayıcının güvenli rastgele sayı üreteciyle çekilir, çekildiği anda kimin çektiği ve saatiyle kaydedilir ve herkes görür. Kayıtlar değiştirilemez (sadece yönetici silebilir); böylece bir kuranın tekrar çekilip çekilmediği de görülür.

## Yönetim ekranı

**Yapılacak** sekmesi açılışta gelir ve sadece iş bekleyen şeyleri gösterir: onay bekleyen kayıtlar, fakülte programındaki değişiklikler, önümüzdeki 3 haftada anlatıcısı olmayan uygulamalar, eşleşmemiş seminerler, masasını seçmemiş kişiler ya da 2'den fazla kişi olan masalar. Hiçbiri yoksa "Her şey yolunda ✓" yazar. Tüm seçimler (masa, anlatıcı, seminer kişisi) seçildiği anda kaydedilir.

---

## Klasördeki dosyalar

| Dosya | Ne işe yarar |
|---|---|
| `index.html`, `style.css`, `js/` | Uygulamanın ekranları |
| `js/veri.js` | Sunucuyla konuşan veri katmanı: kayıtları telefona indirir, birkaç saniyede bir değişenleri alır, internetsiz de son halini gösterir |
| `sunucu/src/` | Sunucu (Cloudflare Worker): giriş, kim neyi görüp değiştirebilir (`kurallar.js`), bildirimler (`push.js`), her sabahki görevler (`zamanli.js`) |
| `sunucu/schema.sql` | Veritabanı tabloları |
| `wrangler.toml` | Cloudflare ayarları (ad, veritabanı, sabah görevinin saati) |
| `data/events.json` | Öğretim yılının ders programı |
| `scripts/` | GitHub görevlerinin betikleri: yedek alma/geri yükleme, ders programı kontrolü |
| `js/sanalmikroskop.js` | Arşivdeki organ adlarını Histology Guide (histologyguide.com) sanal preparatlarına bağlar; sadece bağlantı verir, görüntü kopyalanmaz. Yeni organ eklenirse buradaki listeye kural eklenir |
| `fonts/` | Yazı tipleri (Inter, Source Serif 4; SIL OFL lisanslı). Uygulamayla birlikte sunulur, Google'dan yüklenmez |
| `gizlilik.html` | Gizlilik ve veri kullanımı sayfası |

---

## İlk kurulum (bir kere)

1. **Cloudflare hesabı:** cloudflare.com'da ücretsiz hesap açın (kart gerekmez). **Workers & Pages** sayfasına bir kez girip *workers.dev* alt alan adını seçin (ör. `histoapp`). Uygulamanın adresi `https://app.<alt-alan-adı>.workers.dev` olur.
2. **Cloudflare anahtarı:** Profil → **API Tokens** → *Create Token* → **Edit Cloudflare Workers** şablonu → izinlere ayrıca **Account · D1 · Edit** ekleyin → oluşturun. Sağ taraftaki **Account ID**'yi de not edin.
3. **GitHub gizli değerleri** (depo → Settings → Secrets and variables → Actions → *New repository secret*):
   - `CLOUDFLARE_API_TOKEN`: 2. adımdaki anahtar
   - `CLOUDFLARE_ACCOUNT_ID`: hesap kimliği
   - `GOREV_ANAHTARI`: en az 32 karakterlik rastgele bir dize (GitHub görevlerinin sunucuya erişmesi için)
   - `YEDEK_SIFRE`: en az 16 karakterlik rastgele bir şifre (yedeklerin şifresi; bölümün ortak bir yerine de yazın)
4. **Yayınlama:** Actions → **Yayınla** → Run workflow. Veritabanını kendisi oluşturur, siteyi yayınlar, PIN ve bildirim anahtarlarını kimseye göstermeden üretir.
5. **Sunucu adresi:** Settings → Secrets and variables → Actions → **Variables** sekmesi → `SUNUCU` = uygulamanın adresi (ör. `https://app.histoapp.workers.dev`). Yedek ve program kontrolü bunu kullanır.
6. **İlk kayıt:** Uygulamayı açın → Profil → **Kayıt ol**. İlk kaydolan kişi otomatik olarak **yönetici** olur ve bölüm kodunu belirler.
7. **Programı yükleme:** Yönetim → Program → **Ders programını yükle** → **Tümünü değiştir**.

Bundan sonra `main` dalına yapılan her değişiklik kendiliğinden yayınlanır.

---

## Günlük kullanım

**Yeni asistan:** Profil → Kayıt ol (bölüm kodu + ad soyad + 6 haneli PIN). Bir yönetici Yönetim → **Yapılacak** sekmesinden onaylar. Masasını kişi Profil'den kendisi seçer.

**PIN unutulursa:** Yönetim → Kişiler → kişinin yanındaki **Diğer** → **PIN'i sıfırla**. Kişi giriş ekranında adını ve yeni PIN'ini yazar; uygulama bölüm kodunu da sorar ve yeni PIN'i kaydeder. Masası, görevleri ve geçmişi olduğu gibi kalır.

**Bölümden ayrılan kişi:** Yönetim → Kişiler → Diğer → **Kaydı sil**.

**Yöneticiliği devretmek:** Yönetim → Kişiler → Diğer → **Yönetici yap**. Bölümde her zaman en az iki yönetici olsun.

---

## Yeni öğretim yılı / program değişikliği

Program `data/events.json` dosyasındadır. Her ders bir satırdır:

```json
{"s":"Tıp D2","c":"tip","date":"2026-11-24","t":"13:30","e":"15:15","k":"U","topic":"Solunum Sistemi Histolojisi","who":"Kemal Ergin","g":"A"}
```

| Alan | Anlamı |
|---|---|
| `s` | Sınıf: `Tıp D1`, `Tıp D2`, `Diş D1`, `Diş D2`, `Diş D3` |
| `c` | `tip` veya `dis` |
| `date` | Tarih, YIL-AY-GÜN biçiminde |
| `t`, `e` | Başlangıç ve bitiş saati |
| `k` | `T` teorik, `U` uygulama, `S` sınav, `M` seminer |
| `topic`, `who` | Konu ve öğretim üyesi |
| `g` | Grup (A, B, C, D), varsa |
| `yer`, `note`, `prep`, `warn` | İsteğe bağlı: derslik, not, hazırlık notu, uyarı |

Yıl içindeki tek tük değişiklikler için dosyaya dokunmayın: uygulamada yönetici olarak takvimde ilgili güne gidip **Düzenle** ya da **+ Ders** kullanın. Dosya sadece yeni öğretim yılının programı için düzenlenir; ardından Yönetim → Program → Ders programını yükle → **Tümünü değiştir** (takvimdeki elle yapılmış düzeltmeler silinir, seminerler kalır).

---

## Bildirimler ve sabah görevleri

Sunucu her sabah 09:00'da (Türkiye saati) kendi kendine çalışır (`sunucu/src/zamanli.js`):

| Gün | Ne gönderilir |
|---|---|
| Pazartesi | Haftanın programı, herkese. Ayrıca konusu yazılmış seminer varsa "Haftanın semineri" (sunan kişi hariç) |
| Pazar–Perşembe | Ertesi gün uygulama varsa herkese kendi masasıyla "Katılıyor musun?"; anlatıcıya "Yarın anlatıcısın" |
| Pazartesi–Cuma | Kişisel hatırlatmalar: seminer (1 hafta ve 1 gün önce), anlatıcılık (1 hafta önce), sınav gözetmenliği (1 hafta önce ve bir önceki iş günü). Cuma günü pazartesinin hatırlatmaları da gider. |
| Pazar | Eski kayıt kalıntılarının temizliği |

Tatil olan günler için katılım sorusu gitmez; tatile denk gelen seminer duyurusu da gönderilmez. Haftalık programda o haftanın tatil ve özel günleri de yazar.

**Tatiller ve özel günler:** Resmi tatiller `js/ozelgunler.js` dosyasında tanımlı (uygulama ve sunucu aynı dosyayı kullanır). Sabit tarihli olanlar her yıl kendiliğinden gelir; **Ramazan ve Kurban Bayramı her yıl değiştiği için yeni yılın tarihleri Diyanet takvimine göre `DINI` listesine eklenmeli** (eksikse Yönetim → Yapılacak'ta uyarı çıkar). Yarıyıl tatili, kongre gibi günleri yönetici Yönetim → Program → "Tatiller ve özel günler"den ekler.

Aynı gün iki kez çalışsa bile bildirim tekrar gitmez. Gönderilen genel bildirimler uygulamada 🔔 kutusunda da saklanır.

- **Kullanıcı tarafı:** Profil → **Bildirimleri aç**. iPhone'da önce uygulama ana ekrana eklenmeli ve oradan açılmalı (iOS 16.4 ve sonrası). Hangi bildirimlerin alınacağı aynı karttan seçilir.
- **Deneme (yönetici):** Profil → Bildirimler → **Deneme gönder** → *Deneme bildirimi*, *Bu haftanın programı* ya da *Yarının katılım sorusu*. Sadece kendi cihazlarına "[Test]" başlığıyla gider.
- Bildirim metinleri `sunucu/src/mesaj/` klasöründedir. Takvim renkleri emojiyle taşınır: 🟣 teorik, 🔴 uygulama, 🟢 Diş teorik, 🟠 Diş uygulama, 📝 sınav.
- Android'de katılım bildiriminin altında **Katılıyorum / Katılamıyorum** düğmeleri çıkar; iPhone düğme göstermez, bildirime dokununca Masalar ekranı açılır.

---

## Uygulama masaları

Alttaki **Masalar** sekmesi her uygulama gününü gösterir: günün oturumları, anlatıcı, 8 masalık kroki ve kimin katılıp katılmadığı.

- Herkes sabit masasını Profil'den kendisi seçer; yönetici gerekirse **Yönetim → Kişiler**'den değiştirir. Her masa en fazla 2 kişiliktir (`js/uygulamalar.js` → `MASA_KAP`).
- Asistan "Katılıyorum / Katılamıyorum" der. Gelemeyen birinin masası boş görünür; katılan başka biri o günlüğüne **Bu masaya geç** ile alabilir.
- Anlatıcılar asistanlar arasından seçilir: takvimdeki ya da Masalar ekranındaki uygulama kartında **🎤 Anlatıcı ol**. Yönetici **Anlatıcı ata / değiştir** ile ya da **Yönetim → Uygulama**'dan herkesi atayabilir.

---

## Ders programı değişiklik kontrolü

Hafta içi her gün 13:20 civarında `.github/workflows/program-kontrol.yml` fakültenin ders programı sayfalarını kontrol eder (adresler: `data/program-sayfalari.json`). Yeni ya da değişmiş bir PDF bulursa histoloji satırlarını karşılaştırır, yöneticilere bildirim gönderir ve ayrıntıyı **Yönetim → Program** sekmesine yazar. Takvim otomatik değişmez: yönetici ilgili günü düzeltip **Baktım** der.

**Her yıl başında:** `data/program-sayfalari.json` içindeki adresleri fakültenin yeni yıl sayfalarıyla değiştirin. Kontrolün son durumu `data/program-durumu.json` dosyasındadır; elle değiştirmeyin.

---

## Ekranlar ve kullanım

- **Bugün kartı:** Takvimin en üstünde kişinin bugünkü ve bir sonraki iş günündeki görevleri, yaklaşan semineri ve ertesi iş günü uygulama varsa "Katılacak mısın?" sorusu.
- **Benim görevlerim** filtresi: takvimde sadece kişinin anlattığı uygulamalar, gözetmen olduğu sınavlar ve sunduğu seminer kalır.
- **Alt menü:** Takvim · Masalar · Arşiv · Araçlar · Profil (· Yönetim). **Araçlar**'da seminer sırası, sınav kâğıtları, kura ve yaklaşan sınavların gözetmen durumu bulunur.

## Tema

Profil → **Tema**'dan uygulamanın renkleri bir histolojik boyaya göre seçilir: H&E (varsayılan), Masson trikrom, PAS, Toluidin mavisi, Gümüşleme, Giemsa. Görünüm Otomatik / Açık / Koyu seçilebilir. Seçim cihazda saklanır.

## Gizlilik ve güvenlik

- Uygulama resmî bir kurum uygulaması değildir; giriş ekranı ve `gizlilik.html` bunu açıkça belirtir. Hiçbir yerde üniversite ya da başka bir hizmetin hesabı istenmez.
- Giriş **ad + 6 haneli PIN** iledir; e-posta yoktur. PIN, sunucudaki gizli bir anahtar ve kişiye özel tuzla özetlenerek saklanır; yöneticiler dahil kimse göremez. 5 hatalı denemeden sonra giriş 15 dakika kilitlenir, tekrarlarsa süre uzar.
- Oturum, telefonda başka sitelerin okuyamadığı bir çerezle tutulur (180 gün, her kullanımda yenilenir). PIN değişince diğer cihazlardaki oturumlar kapanır.
- **Bölüm kodu** sadece kayıt olurken ve PIN sıfırlandıktan sonraki ilk girişte sorulur. Yönetim → Kişiler → **Bölüm kodu**'ndan değiştirilir.
- Kişiler, seminerler, anlatıcılar, arşiv, masalar, katılımlar ve doğum günleri sadece **onaylanmış üyelere** açıktır; kim neyi görüp değiştirebilir `sunucu/src/kurallar.js` dosyasında tek yerde yazılıdır. Giriş yapmamış biri sadece fakültenin zaten yayımladığı ders programını görür.
- Gizli değerler (Cloudflare anahtarı, görev anahtarı, yedek şifresi) sadece GitHub'ın gizli değerlerinde durur; hiçbir dosyaya ya da kayda yazılmaz. PIN ve bildirim anahtarlarını yayınlama görevi kendisi üretir ve doğrudan Cloudflare'e verir.

## Yedekleme

**Veritabanı yedeği** görevi her pazar gece 04:30'da veritabanının tamamını (bildirim abonelikleri ve oturumlar hariç) indirir, `YEDEK_SIFRE` ile şifreler ve GitHub'da 90 gün saklar. Actions → Veritabanı yedeği → bir çalıştırma → en alttaki **Artifacts**. Ayrıca Cloudflare veritabanı son 7 günün herhangi bir anına geri sarılabilir.

**Geri yükleme:** Actions → **Yedekten geri yükle** → yedeğin alındığı çalıştırmanın numarasını (adres çubuğundaki `/runs/` sonrasındaki sayı) yazın. Önce işaretsiz çalıştırın: ne yükleneceğini gösterir, bir şey değiştirmez. Sonra **gercekten** kutusunu işaretleyip yeniden çalıştırın. Yedekteki kayıtlar yedekteki haliyle yazılır; sonradan eklenmiş kayıtlara dokunulmaz.

> PIN özetleri yedekte de bulunur ama sunucudaki gizli anahtar olmadan işe yaramaz. Sunucu tamamen silinip yeniden kurulursa herkes ilk girişte bölüm koduyla yeni PIN belirler.

---

## Sorun çıkarsa

- **Giriş yapılamıyor, "sunucuya ulaşılamadı":** Actions → Yayınla görevinin son çalıştırması başarılı mı? Cloudflare panelinde Workers → app → Logs.
- **"Bu işlem için yetkin yok":** Kişinin hesabı onaylanmamış olabilir.
- **Bildirim gelmiyor:** Profil → Bildirimler'de "açık" yazıyor mu? Yönetici *Deneme bildirimi* ile kontrol edebilir. iPhone'da uygulama ana ekrandan açılmış olmalı.
- **Telefonda eski sürüm görünüyor:** Uygulamayı tamamen kapatıp yeniden açın.

### Yerelde çalıştırma (geliştirme)

```
cd sunucu && npm ci && cd ..
printf 'PIN_BIBERI=yerel\nGOREV_ANAHTARI=yerel\n' > .dev.vars
sunucu/node_modules/.bin/wrangler d1 execute histoapp --local --file=sunucu/schema.sql
sunucu/node_modules/.bin/wrangler dev
```
