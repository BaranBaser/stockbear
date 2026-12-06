# Yerel test kanıtı · 7 Aralık 2026

V2, `bde0be7`. Node 24.23.0 ve npm 11.21.3. npm ci, tip kontrolü, lint, 23 dosyada 154 test, build ve 15 sayfa / 46 statik dosya smoke kontrolü geçti. Audit orta eşikte geçti, yedi düşük seviye bulgu bildirdi. Başlangıçta 21 dosyada 151 test geçti.

SB-001 odak kontrolü 4 dosyada 24 test. Auth olayları testte taklit edildi. Aynı hesap için storage event, hesap geçişi, sayfa bağlamının yeniden kurulması, geciken sorgu ve eski kaydın korunduğu kontrollü kopya doğrulandı.

SB-028 yakalama kilidi ve değişmiş ekranı reddetme otomatik testte doğrulandı.

Node 24.23.0 ve npm 11.21.3 ile npm ci, tip kontrolü, lint, build ve smoke geçti. Başlangıç 145 test, son durum 150 test. Smoke 15 sayfa ve 44 varlık dosyası doğruladı. Audit orta seviye eşiğinde geçti ve yedi düşük seviye bulgu bildirdi.

Volatilite testleri tek varlık, tam pozitif, sıfır ve tam negatif korelasyon, eksik tarih ve geçersiz değer senaryolarını kapsar. Depolama açıklaması, ortak BIST evreni ve RSI için ayrı regresyon testleri vardır.

PR #3'teki önceki katalog commit'i b15bb94 için iki Vercel Preview kontrolü başarılı. Yeni düzeltmeler için üretim kanıtı yok.
