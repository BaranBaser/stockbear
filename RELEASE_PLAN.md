# Stockbear geliştirme durumu

Kaynak depo: https://github.com/tvcrazylol-prog/stockbear (Private).
Yayın: https://stockbear-bay.vercel.app. Node.js 24 kullanılır.

## İnceleme düzeltmeleri — 13 Kasım 2026

[AUDIT_FIXES.md](AUDIT_FIXES.md), F01–F14 için uygulanan davranışı, kanıtı ve
kalan sınırları ayrı listeler. Bu düzeltmeler 13 Kasım inceleme paketindedir;
önceki Vercel yayını bunların doğrulandığı anlamına gelmez.

Öncelikli devam işleri: hesap bazlı veri sahipliği ve kontrollü misafir veri
aktarımı; user_id/RLS ve iki hesap testi; dağıtık kota ve ortak cache;
sunucu alarmları/seans takvimi; gerçek işlem/nakit tarihleriyle aynı dönem
portföy benchmark'ı. Yük testi yapılmadan kapasite sözü verilmemeli.

## Geliştirmeye devam

`npm ci`, `npx tsc --noEmit`, `npm run lint:check`, `npm test`, `npm run build`,
`npm run smoke`. Tam lintteki eski biçimlendirme borcu ayrı iştir.
[AUTH_SETUP.md](AUTH_SETUP.md) hesap/mail, [DEPLOYMENT.md](DEPLOYMENT.md) yayın
ayarlarını içerir. Şifre sıfırlama canlı uçtan uca kontrolü açık kalmıştır.
Yeni özel depo eski Lovable bağlantısına veya Vercel Git otomasyonuna otomatik
bağlanmış sayılmaz; mevcut yayın CLI ile yapılmıştır.

[Önceki plan ve tarihsel kanıtlar](docs/history/release-plan-before-audit.md)
artık arşivdedir; mevcut durum olarak yorumlanmamalı.
