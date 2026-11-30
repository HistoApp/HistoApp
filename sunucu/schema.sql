-- HistoApp veritabanı (Cloudflare D1 / SQLite)

-- Uygulama verisi: her satır bir belge. "yol" eski düzenle aynıdır (ör. users/abc, katilim/2026-12-03/kisiler/abc).
-- grup: yolun koleksiyon adları (ör. "katilim/kisiler"); kol: belgenin bulunduğu koleksiyonun tam yolu.
-- Silinen belgeler "silindi=1" olarak kalır ki açık olan telefonlar silindiğini öğrensin.
CREATE TABLE IF NOT EXISTS belgeler (
  yol     TEXT PRIMARY KEY,
  kol     TEXT NOT NULL,
  grup    TEXT NOT NULL,
  veri    TEXT,
  surum   INTEGER NOT NULL,
  silindi INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS belgeler_surum ON belgeler (surum);
CREATE INDEX IF NOT EXISTS belgeler_kol ON belgeler (kol);

-- Her yazmada bir artan sayaç (telefonlar "şu sürümden sonra ne değişti" diye sorar)
CREATE TABLE IF NOT EXISTS sayac (id INTEGER PRIMARY KEY CHECK (id = 1), n INTEGER NOT NULL);
INSERT OR IGNORE INTO sayac (id, n) VALUES (1, 0);

-- Giriş bilgileri: e-posta yok. Ad sadeleştirilerek anahtar yapılır, PIN tuzlanıp özetlenir.
-- pin_ozet boşsa kişi ilk girişte bölüm koduyla kendi PIN'ini belirler (eski sistemden aktarılanlar).
CREATE TABLE IF NOT EXISTS hesaplar (
  uid        TEXT PRIMARY KEY,
  ad_anahtar TEXT NOT NULL UNIQUE,
  pin_ozet   TEXT,
  tuz        TEXT,
  hatali     INTEGER NOT NULL DEFAULT 0,
  kilit      INTEGER NOT NULL DEFAULT 0,
  olusturma  INTEGER NOT NULL
);

-- Oturumlar: tarayıcıdaki çerezin özeti tutulur, kendisi değil.
CREATE TABLE IF NOT EXISTS oturumlar (
  ozet TEXT PRIMARY KEY,
  uid  TEXT NOT NULL,
  son  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS oturumlar_uid ON oturumlar (uid);

-- Bildirim abonelikleri (Web Push). Kimse okuyamaz, sadece sunucu kullanır.
CREATE TABLE IF NOT EXISTS aboneler (
  endpoint  TEXT PRIMARY KEY,
  uid       TEXT NOT NULL,
  abonelik  TEXT NOT NULL,
  cihaz     TEXT,
  t         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS aboneler_uid ON aboneler (uid);

-- Zamanlanmış işlerin "bunu zaten gönderdim" kayıtları
CREATE TABLE IF NOT EXISTS gonderilenler (
  anahtar TEXT PRIMARY KEY,
  t       INTEGER NOT NULL
);
