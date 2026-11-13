# İnceleme bulguları ve düzeltmeler — 13 Kasım 2026

Temel: özel depodaki `98e4e987980b9456b87376556679d4e60ea7c4d7`.
Öncelikler geliştirme sırasıdır, CVSS puanı değildir.

| Bulgu | Uygulanan davranış | Kanıt / kalan sınır |
| --- | --- | --- |
| F01 | Maliyet getirisini son ayın BIST getirisiyle karşılaştıran sorgu ve sonuç kaldırıldı. İşlem/nakit tarihleri bulunmadığı için karşılaştırma hesaplanamıyor açıklaması var. | Aynı tarihli gerçek portföy performansı eklenene kadar kıyas kapalı. |
| F02 | Yeni pozisyon yalnızca BIST sembolü ve sağlayıcıdan doğrulanmış TRY fiyatıyla eklenir. Eski yabancı kayıtlar silinmez; TL değer/KZ toplamı ve CSV engellenir. Yabancı fiyat varsa kendi para birimiyle, toplama dahil olmadığı belirtilerek gösterilir. | `product-correctness.test.ts`: USD/bilinmeyen para birimi/legacy AAPL; tarayıcıda AAPL reddi. FX dönüşümü eklenmedi. |
| F03–04 | Simülasyon tek reducer ile atomik işlem uygular. Sonlu pozitif tam sayı adet, nakit ve eldeki adet denetlenir. Grafik, işlem ve değerleme aynı sabit senaryo serisini okur; Math.random kaldırıldı. | Negatif/0/NaN/Infinity/kesirli adet, yetersiz nakit, fazla satış, al-sat değer korunumu, tekrar üretilebilirlik testleri. Tarayıcıda negatif alım reddi ve işlem sonrası net değerin korunması geçti. Senaryo kurgusaldır; canlı fiyat/komisyon/vergi içermez. |
| F05 | Bütün sayfalarda ortak tarayıcı verisi açıklaması; hesap değişince ayrıca uyarı. | `local-account-notice.test.tsx`: hesap değişimi ve kapalı depolama. Hesap bazlı veri izolasyonu/bulut senkronizasyonu yok; ayrı user_id/RLS tasarımı ve iki hesapla erişim testleri gerekli. |
| F06–07 | Sentetik haber ve takvim kayıtları kaldırıldı. Kaynak, asOf, fetchedAt, items, status ve error sözleşmesi; provider/şema hatası, boş ve kısmi sonuç ayrılıyor. Sorgu hatası boş başarılı içerik olarak yutulmuyor; eski React Query sonucu kalırsa güncel olmayabileceği belirtilir. Takvim ISO zamanını taşır; tarih ve saat Europe/Istanbul ile üretilir. | Kesinti/boş/kısmi/bozuk yanıt ve UTC/New York sunucu saat diliminde Türkiye tarih sınırı testleri. Gerçek sağlayıcıda boş haber sonucu ve dolu takvim Türkiye saatleriyle görüldü. Sentiment yalnızca gerçek gelen haberleri kullanır; otomatik etiketler yorumdur. |
| F08 | BIST + global evrenin tamamı sayfalı olarak erişilebilir. Varsayılan 20, azami 40 sembol; evren/sayfa/sembol listesi/gelen/başarısız/atlanan/nextOffset görünür. Her sayfa 20 saniyelik toplam bütçeye bağlıdır. | THYAO'nun ilk 80 dışında bir sayfada alınması, kısmi hata ve deadline testi. Ana AI ekranı ilk sayfa olduğunu söyler; Piyasa Özeti tablosu devam sayfalarını açar. Bu toplu arka plan taraması değildir. |
| F09 | Ortak HTTP adapter: başlık ve JSON gövdesini kapsayan deadline, AbortController, finally cleanup; Yahoo/haber/takvim 8 sn, Kronos 25 sn. Quote toplama ve teknik sayfa 20 sn sert bütçe. Process cache/pending kapasitesi sınırlı; haber/takvim/tarama/Kronos istekleri birleştirilip kısa süre saklanır. Tekrarlanan haber/takvim arızasında 30 sn devre kesici; otomatik retry kapalı. | Gövde timeout, cleanup, istek birleştirme, kapasite ve devre kesici testleri. Cache/devre kesici instance içindir. Dağıtık kullanıcı/IP kotası, ortak cache, barındırma güvenlik kuralları ve yük testi yapılmadı; kapasite/kullanıcı sayısı iddiası yok. |
| F10 | Getiri ufukları 1/5/21 işlem günü. Gerekli 2/6/22 kapanış yoksa null/Hesaplanamıyor. Radar eksik veriyi 0 olarak doldurmaz; puan ölçeği olduğu açıklanır. | Bilinen altı kapanışla beş seans getirisi ve yetersiz geçmiş testleri. |
| F11 | Alarm fiyatı para birimi ve sağlayıcı zamanını korur; eksik/farklı para birimi/eski fiyatın etkisi gösterilir. Yalnızca TRY ve son 36 saat içindeki fiyat tetikler. Olay kimliği ve 30 dk cooldown kalıcı alarm geçmişinden kontrol edilir; kayıt başarısızsa bildirim gönderilmez. Tetikleme sayısından uydurulan yüzde kaldırıldı. | Yeniden store oluşturma, aynı quote, yeni quote cooldown, farklı alarm, depolama hatası ve eski/gelecek/USD fiyat testleri. Geçmiş 100 olayla sınırlı; geçmişi elle temizlemek tekrar kontrolünü de sıfırlar. Arka plan push/seans takvimi eklenmedi. |
| F12 | getRouter her çağrıda ayrı router ve QueryClient oluşturur; modül singleton'ları kaldırıldı. | Aynı private query key ile iki farklı URL'nin eşzamanlı yüklenmesinde alice/bob ayrımı testi. Özel finans verisi SSR'a taşınmadı. |
| F13 | Davranış testleri ve CI lint:check kapısı eklendi. Tam lint/format komutu korunur; lint:check yalnızca eski biçimlendirme borcunu dışarıda bırakan anlamsal kapıdır. | 133 test; TypeScript, anlamsal lint, üretim build ve 15 sayfa smoke geçti. Coverage yüzdesi ölçülmedi. Tarayıcı kontrolleri bu dosyada ayrı belirtilir; dış hizmetlerin gelecekteki kullanılabilirliği garanti edilmez. |
| F14 | package adı stockbear. LICENSE olmadan MIT iddiası kaldırıldı; yeni bir lisans atanmadı. Symbol/name/sector metadata'sından tüm örnek fiyat ve temel değerler çıkarıldı. PDF/PNG araçları indirme anında dinamik yüklenir. Eski plan arşive ayrıldı. | Yeni rapor route chunk'ı yaklaşık 11.3 kB; jsPDF ayrı yüklenir. Bu ilk yük toplamı veya ölçülmüş kullanıcı performansı değildir. Recharts major upgrade/görsel regresyonu ve üretim performans ölçümü ayrı iş. |

## Kontroller

```sh
npx tsc --noEmit
npm run lint:check
npm test
npm audit --audit-level=moderate
npm run build
npm run smoke
```

Son çalıştırma: 17 dosyada 133 test geçti; paket güvenlik denetimi 0 bilinen
açık bildirdi. Üretim derlemesi ve 15 sayfa / 41 varlık smoke kontrolü geçti.
Yerel üretim sunucusunda Piyasa Özeti taramasının 1–20 ve 21–40 sayfaları
açıldı; her ikisinde 20 gelen, 0 başarısız, 0 atlanan sonucu görüldü. Bu iki
sayfanın sonucu tüm evrenin başarılı olduğu anlamına gelmez. Aynı derlemede
gerçek takvim içeriği Türkiye saatleriyle ve simülasyon alımı sonrası net
değerin 100.000 TL kaldığı doğrulandı; kontrol edilen tarayıcıda konsol hatası
görülmedi. Ekran görüntüsü `.release-evidence/simulation-fixed.png` altında
yereldir ve depoya eklenmez. Bu doğrulamalar yerel üretim derlemesine aittir;
bu düzeltme paketinin Vercel yayını yapılmadı.

Eski soft-deadline testi, 1 ms bütçeyle 2 ms süren işi başarılı kabul ediyordu.
Yeni sert deadline şartına uygun olarak test, hızlı A sonucunun korunmasını,
takılan B'nin timeout olmasını ve C'nin başlatılmamasını doğrular. Deadline
gevşetilmedi. Gerçek bildirim izni, çoklu sekmelerde atomik kilitleme, dağıtık
kota ve yük testi bu kontrollerin kanıtı değildir.
