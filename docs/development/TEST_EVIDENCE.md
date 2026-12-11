# Yerel test kanıtı · 7 Aralık 2026

V7.1.11 · Android ön kontrolü. Node 24 ile üç ayrı fixture testi geçti. HTTPS, manifest, doğrudan 200, MIME, paket ve imza eşleşmesi kontrol edildi. 211 uygulama testi, tip kontrolü, lint, yerel RLS, audit, build ve smoke tekrar geçti. Gerçek imza sağlandığında komut `node scripts/check-android-origin.mjs <https-origin> <paket-kimliği> <sertifika-sha256>`. Mevcut production manifesti ve Digital Asset Links 404 döndü.

V7.1.11 · 2.3. TypeScript, lint, 211 test, yerel RLS, secret kontrolü, orta eşikte audit, build ve 15 sayfalık smoke geçti. Canlı Yahoo chart metadata’sı BIST, Nasdaq, endeks, metal, döviz ve kripto örneklerinde karşılaştırıldı. Testler borsa eş adları ile sembol, borsa, fiyat birimi ve varlık türü uyuşmazlıklarını kapsar.

V7.1.10 · 2.21, 4.4, SB-039. TypeScript, lint, 201 test, yerel PostgreSQL RLS, secret kontrolü, build ve 15 sayfalık smoke geçti. Audit orta eşikte geçti, yedi düşük bulgu. Worker regresyonları genel önbellek kapsamını, sürüm temizliğini ve bağlantı hatasında 503 fallback yanıtını doğrular. Smoke manifest MIME türü ve PNG boyutlarını kontrol eder.

V7.1.9 · 2.2. TypeScript, lint, 199 test, yerel RLS, build, secret kontrolü ve 15 sayfalık smoke geçti. Karışık gün ve başarısız yenileme regresyonu, yön sıraları ve hacimde eksik/sıfır ayrımı test edildi.

V7.1.8 · 1.7, 1.9, 1.10. Node 24 ve npm 11 ile temiz kurulum, secret kontrolü, TypeScript, lint, 29 dosyada 198 test, yerel RLS, build ve release smoke geçti. Smoke 15 sayfa ve 48 varlığı, istek başına CSP nonce değerini, yerel font lisansını ve RPC yöntem/URL sınırını doğruladı. Orta eşikte bağımlılık denetimi geçti ve geliştirme zincirinde yedi düşük seviye bulgu bildirdi. Dağıtık limit ve canlı RLS için yerel kanıt yeterli değildir.

7 Aralık 2026 · V6 `2092a09`: Node 24 ile tip kontrolü, lint, 25 dosyada 162 test, orta eşikte audit (7 düşük), build ve 15 sayfa / 48 statik dosya smoke başarılı. Yeni testler Nasdaq kimliği ve kalıcı kod, gram/ons ayrımı, kripto yıllıklandırması, dört paralel istek sınırı ve eksik veriyle BEKLE ayrımını kapsar.

V3 `ce59219`. Temiz kurulum, tip kontrolü, lint, 24 dosyada 160 test, audit (orta eşik başarılı; 7 düşük bulgu), build ve 15 sayfa / 48 statik dosya smoke kontrolü geçti. İlk SB-014 testi, eksik hacmin 0 olarak gelmesi nedeniyle beklendiği gibi başarısız oldu; düzeltme sonrasında geçti. Testler gerçek sıfır/eksik hacim ayrımı, iki yönlü sıralama, OBV/VWAP, yatay trend, RSI ve ortak tarihli normalize karşılaştırmayı kapsıyor. CI secret denetimi temiz ağaçta geçti ve izole geçici Git testinde yapay kimlik bilgisi desenini değer yazdırmadan reddetti.

`fe45d0b` rapor renk ve PNG düzeltmesiyle tip kontrolü, lint, 24 dosyada 160 test, build ve smoke tekrar geçti.

V2, `bde0be7`. Node 24.23.0 ve npm 11.21.3. npm ci, tip kontrolü, lint, 23 dosyada 154 test, build ve 15 sayfa / 46 statik dosya smoke kontrolü geçti. Audit orta eşikte geçti, yedi düşük seviye bulgu bildirdi. Başlangıçta 21 dosyada 151 test geçti.

SB-001 odak kontrolü 4 dosyada 24 test. Auth olayları testte taklit edildi. Aynı hesap için storage event, hesap geçişi, sayfa bağlamının yeniden kurulması, geciken sorgu ve eski kaydın korunduğu kontrollü kopya doğrulandı.

SB-028 yakalama kilidi ve değişmiş ekranı reddetme otomatik testte doğrulandı.

Node 24.23.0 ve npm 11.21.3 ile npm ci, tip kontrolü, lint, build ve smoke geçti. Başlangıç 145 test, son durum 150 test. Smoke 15 sayfa ve 44 varlık dosyası doğruladı. Audit orta seviye eşiğinde geçti ve yedi düşük seviye bulgu bildirdi.

Volatilite testleri tek varlık, tam pozitif, sıfır ve tam negatif korelasyon, eksik tarih ve geçersiz değer senaryolarını kapsar. Depolama açıklaması, ortak BIST evreni ve RSI için ayrı regresyon testleri vardır.

PR #3'teki önceki katalog commit'i b15bb94 için iki Vercel Preview kontrolü başarılı. Yeni düzeltmeler için üretim kanıtı yok.
