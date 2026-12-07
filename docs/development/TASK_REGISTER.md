# SB görevleri

TESTED, ilgili otomatik kontrolün geçtiğini belirtir. VERIFIED için bütün kabul koşullarına kanıt gerekir.

| Görev | Konu | Durum |
| --- | --- | --- |
| SB-001 | Kullanıcı hesapları arasında veri izolasyonu | TESTED · 909d122 |
| SB-002 | Supabase bulut senkronizasyonu ve RLS | IN_PROGRESS · Yerel PostgreSQL'de sahiplik migration'ı, iki farklı kimlik ve anonim erişim testi. Gerçek hesaplar ve istemci eşitlemesi açık. |
| SB-003 | Kullanıcı veri açıklamalarının düzeltilmesi | TESTED · 1fcc4ab |
| SB-004 | Hisse listeleri arasındaki tutarsızlık | TESTED · 054bb62 |
| SB-005 | Enstrüman kimliğini sembolden ayırma | IN_PROGRESS · Analiz kesin sembolü katalog kimliğine çözüyor; çakışmada seçim sunuyor. Alarm ve portföy bağlantısı açık. |
| SB-006 | Resmî BIST kataloğunu tamamlamak | BLOCKED · resmî döküm ve bağımsız referans |
| SB-007 | Nasdaq ve uluslararası varlık desteği | IN_PROGRESS · Ortak analiz, takip fiyatı, katalog taraması, geçmiş tahmin testi ve desteklenen varlıkların raporları bağlı. Alarm, portföy ve filtre eşitliği açık. |
| SB-008 | Portföy volatilitesinin yanlış hesaplanması | TESTED · f22386a |
| SB-009 | RSI hesaplamasında sabit fiyat serisi hatası | TESTED · 0f54402 |
| SB-010 | Teknik puanlama ve trend tespitindeki asimetri | TESTED · 9f9051c |
| SB-011 | AI model değerlendirme örnekleminin yetersizliği | TODO |
| SB-012 | Tahmin aralıklarının istatistiksel kalibrasyonu | TODO |
| SB-013 | Kronos entegrasyonunun güvenilirliğinin artırılması | IN_PROGRESS · Sürüm etiketli isteğe bağlı sunucu sağlayıcısı, doğrulama, tekrar ve süreç içi devre kesici. Canlı sağlayıcı ve sağlık sözleşmesi doğrulanmadı. |
| SB-014 | Eksik verilerin sıfır olarak saklanması | TESTED · 8bb4505 |
| SB-015 | Tek fiyat sağlayıcısı bağımlılığı | TODO |
| SB-016 | Temettü, bölünme ve kurumsal aksiyonlar | TODO |
| SB-017 | Gerçek işlem defteri geliştirilmesi | TODO |
| SB-018 | Çoklu para birimi ve uluslararası portföy | TODO |
| SB-019 | Gerçekçi işlem maliyetleri | TODO |
| SB-020 | AI benchmark ve gelişmiş backtest | TODO |
| SB-021 | Sunucu tabanlı 7/24 alarm sistemi | IN_PROGRESS · Alarm ve teslimat tabloları ile aynı sağlayıcı fiyat zamanında tekrar engeli test edildi. Scheduler ve kapalı sayfada teslimat açık. |
| SB-022 | Alarm fiyat tazeliği ve işlem seansı kontrolü | IN_PROGRESS · Alarm kurulmadan önceki fiyat reddedilir. Canlı seans ve scheduler entegrasyonu açık. |
| SB-023 | Toplu fiyat sorgularının optimizasyonu | TODO |
| SB-024 | Paylaşılan dağıtık cache | TODO |
| SB-025 | Global rate limiting ve kötüye kullanım koruması | IN_PROGRESS · Sunucu fonksiyonları için süreç içi bütçe ve eşzamanlılık sınırı; dağıtık kota ve hesap bazlı bütçe açık. |
| SB-026 | Screener veri kapsamı ve filtre hataları | IN_PROGRESS · Nasdaq ve metal taraması doğrulandı. BIST fiyat sınırları isteğe bağlı; tarama türü ve sıralama yenilemede korunuyor. Gelişmiş fiyat filtreleri BIST ile sınırlı. |
| SB-027 | Karşılaştırma ekranındaki matematiksel tutarsızlık | TESTED · a2dc936 |
| SB-028 | Rapor oluşturma sırasında yarış koşulu | VERIFIED · bde0be7, fe45d0b |
| SB-029 | PDF raporunun sayfa dışına taşması | TESTED · Bölüm sınırlarında sayfalama. Tarayıcıdan indirilen dar ekran QQQ raporunun 5 A4 sayfası görüntülenerek kontrol edildi. |
| SB-030 | Sentiment analizinin geliştirilmesi | TODO |
| SB-031 | Yedekten geri yükleme sistemi | TODO |
| SB-032 | Eşzamanlı sekme işlemlerinde veri kaybı | TODO |
| SB-033 | Gerçek piyasa verisiyle Paper Trading | TODO |
| SB-034 | Authentication E2E testleri | TODO |
| SB-035 | HTTP güvenlik politikaları | IN_PROGRESS · SSR nonce/CSP ve HTTPS güvenlik başlıkları, aynı kaynaktan font; gerçek auth ve cihaz akışı doğrulaması açık. |
| SB-036 | Geçmiş kimlik bilgisi bulgusunun kapatılması | IN_PROGRESS · f65e558, token rotasyonu açık |
| SB-037 | Eski bağımlılıkların güncellenmesi | TODO |
| SB-038 | Test coverage, browser testleri ve finansal doğrulama | TODO |
| SB-039 | PWA ve offline çalışma | IN_PROGRESS · manifest ve yerel tarayıcıda genel offline açılış doğrulandı |
| SB-040 | Android ve iOS uygulamasına dönüştürme | TODO |
| SB-041 | Finansal tablolar ve temel analiz | TODO |
| SB-042 | Monitoring, loglama ve servis sağlık kontrolleri | TODO |
| SB-043 | Büyük kaynak dosyalarının bölünmesi | TODO |
| SB-044 | Arayüz kalitesinin ve kullanılabilirliğin artırılması | TODO |
| SB-045 | Proje belgelerinin güncellenmesi | TODO |
| SB-046 | Finansal veri kullanım ve dağıtım hakları | BLOCKED · sağlayıcı koşulları ve lisans kararı |

## Belgelendirme görevleri

| Görev | Konu | Durum |
| --- | --- | --- |
| DOC-KVKK | Veri sorumlusunun doğrulanmış adı veya unvanı, iletişim kanalı ve yayımlanmış KVKK aydınlatma metni bağlantısıyla README'deki yer tutucuları değiştir. | TODO · Yetkili bilgiler bekleniyor. |
