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

## TradingView rekabet kapsamı — 11 Aralık 2026

Hedef: TradingView Android/Basic temel kullanım senaryolarını karşılayan, Türkiye odaklı, çoklu varlık profesyonel finansal analiz terminali. Kaynak referansları: [Android uygulaması](https://play.google.com/store/apps/details?id=com.tradingview.tradingviewapp&hl=tr), [plan karşılaştırması](https://www.tradingview.com/pricing/). Rakip limitleri değişebilir; uygulama öncesinde yeniden doğrulanır.

Aşağıdaki 12 paket 96 izlenebilir kabul hedefidir; 46 mevcut SB görevi ve Master Audit aynen geçerlidir. Örtüşen SB işi bir kez uygulanır ve ortak kanıt iki kayda bağlanır; 46+96 bağımsız iş veya tek bir tamamlanma yüzdesi olarak sayılmaz. TODO, yeni hedefin henüz uçtan uca doğrulanmadığını belirtir; mevcut kısmi özellikleri yok saymaz. TESTED/VERIFIED statüleri yalnız kanıtla yükseltilir. P0 temel terminal/yayın kapısı, P1 kapsam genişletme, P2 ileri strateji aşamasıdır; mobil mağaza yayınları ayrıca onaylanır.

### TV-P01 · Profesyonel grafik motoru (P0)

İlgili mevcut görevler: SB-005, SB-007, SB-038, SB-044.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-001 | 17+ grafik türü | TODO |
| TV-002 | 1m, 3m, 5m, 15m, 30m, 1h, 4h, 1D, 1W, 1M zaman dilimleri | TODO |
| TV-003 | Dört eşzamanlı grafik ve senkronize çapraz imleç | TODO |
| TV-004 | Trend çizgileri ve kanallar | TODO |
| TV-005 | Fibonacci ve Gann çizim araçları | TODO |
| TV-006 | Destek/direnç çizimleri ve düzenleme | TODO |
| TV-007 | Bar Replay, ileri sarma ve gelecek veri sızıntısının engellenmesi | TODO |
| TV-008 | Grafik şablonları, otomatik kayıt ve geri yükleme | TODO |

Paket kabul kapısı: Masaüstü ve mobilde OHLC, yakınlaştırma, çizim kalıcılığı ve replay regresyonları; yalnız lisanslı ve doğrulanmış zaman dilimleri açılır.

### TV-P02 · Teknik analiz motoru (P0)

İlgili mevcut görevler: SB-009, SB-010, SB-038, SB-044.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-009 | 100+ belgelenmiş teknik gösterge | TODO |
| TV-010 | RSI, MACD, ATR, ADX, VWAP, OBV | TODO |
| TV-011 | Ichimoku, Supertrend, Stochastic | TODO |
| TV-012 | Volume Profile (veri uygunluğuyla) | TODO |
| TV-013 | Otomatik mum formasyonu tespiti | TODO |
| TV-014 | Otomatik destek ve direnç | TODO |
| TV-015 | Çoklu zaman dilimi analizi | TODO |
| TV-016 | Özelleştirilebilir gösterge parametreleri ve 25 eşzamanlı gösterge hedefi | TODO |

Paket kabul kapısı: Bağımsız referans serilerinde sonuç toleransları, warm-up/eksik veri ve kapalı mum testleri; mobil performans ölçümü.

### TV-P03 · Finansal veri altyapısı (P0)

İlgili mevcut görevler: SB-004, SB-005, SB-006, SB-007, SB-014, SB-015, SB-016, SB-023, SB-024, SB-046.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-017 | BIST, Nasdaq, NYSE ve ETF kapsamı | TODO |
| TV-018 | Forex, emtia, kripto ve endeksler | TODO |
| TV-019 | TEFAS, KAP ve Eurobond | TODO |
| TV-020 | Dakikalık OHLCV ve 10.000+ geçmiş mum hedefi | TODO |
| TV-021 | Lisanslı canlı veya gecikmeli fiyat, kaynak ve tazelik etiketleri | TODO |
| TV-022 | Alternatif sağlayıcılar ve kimlik doğrulaması | TODO |
| TV-023 | WebSocket, ortak cache ve kota yönetimi | TODO |
| TV-024 | Temettü, bölünme ve kurumsal aksiyon düzeltmeleri | TODO |

Paket kabul kapısı: Varlık × zaman dilimi × sağlayıcı kapsama matrisi; lisans ve maliyet kanıtı, seans ve para birimi testleri; eksik veri uydurulmaz.

### TV-P04 · AI ve Quant analiz (P0)

İlgili mevcut görevler: SB-010, SB-011, SB-012, SB-013, SB-020.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-025 | Açıklanabilir AL/SAT/BEKLE sinyalleri | TODO |
| TV-026 | Model ve gösterge benchmark karşılaştırmaları | TODO |
| TV-027 | Piyasa rejimi analizi | TODO |
| TV-028 | Kalibre edilmiş olasılıksal fiyat senaryoları | TODO |
| TV-029 | Örneklem dışı performans ölçümü | TODO |
| TV-030 | Otomatik risk değerlendirmesi | TODO |
| TV-031 | Portföy odaklı analiz | TODO |
| TV-032 | Zaman damgalı geçmiş sinyal performans kaydı | TODO |

Paket kabul kapısı: Walk-forward, look-ahead ve survivorship bias kontrolleri; basit benchmark, maliyet, kalibrasyon ve ileriye dönük sonuç; garanti getiri iddiası yok.

### TV-P05 · Gelişmiş Screener (P1)

İlgili mevcut görevler: SB-007, SB-023, SB-025, SB-026, SB-041.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-033 | Teknik ve temel analiz filtreleri | TODO |
| TV-034 | Çoklu koşullu AND/OR taramalar | TODO |
| TV-035 | Piyasa heatmap | TODO |
| TV-036 | Sektör rotasyonu | TODO |
| TV-037 | Hacim anomalileri | TODO |
| TV-038 | Otomatik zamanlanmış tarama | TODO |
| TV-039 | Korelasyon matrisi | TODO |
| TV-040 | Kaydedilebilir tarama şablonları | TODO |

Paket kabul kapısı: Filtre doğruluğu, kapsam, eksik veri, sayfalama, kota ve tarama süresi testleri.

### TV-P06 · Alarm ve bildirim sistemi (P0)

İlgili mevcut görevler: SB-005, SB-021, SB-022, SB-025.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-041 | 7/24 sunucu tabanlı scheduler | TODO |
| TV-042 | Fiyat ve hacim alarmları | TODO |
| TV-043 | RSI ve MACD dahil gösterge alarmları | TODO |
| TV-044 | Çoklu koşullu alarm | TODO |
| TV-045 | Portföy değer değişimi alarmları | TODO |
| TV-046 | Mobil push bildirimleri | TODO |
| TV-047 | Telegram ve e-posta bildirimleri | TODO |
| TV-048 | Güvenli webhook entegrasyonu | TODO |

Paket kabul kapısı: Kapalı tarayıcıda teslimat, seans/tazelik, yeniden deneme, idempotency ve izin testleri; 100 fiyat ve 50 gösterge alarmı hedefi kapasiteye bağlı.

### TV-P07 · Profesyonel portföy (P1)

İlgili mevcut görevler: SB-008, SB-016, SB-017, SB-018, SB-027.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-049 | Çoklu portföy ve para birimi | TODO |
| TV-050 | Gerçek işlem defteri | TODO |
| TV-051 | Temettü ve nakit akışı | TODO |
| TV-052 | Gerçekleşmiş ve gerçekleşmemiş kâr/zarar | TODO |
| TV-053 | Benchmark karşılaştırması | TODO |
| TV-054 | Sharpe, Sortino, VaR, Max Drawdown | TODO |
| TV-055 | Kısıtlı portföy optimizasyonu | TODO |
| TV-056 | Kur ve enflasyon etkisi | TODO |

Paket kabul kapısı: Referans defter ve getirilerle mutabakat; 10 portföy ve portföy başına 150 varlık hedefi; maliyet ve kur tarihleri doğrulanır.

### TV-P08 · Paper Trading ve backtest (P1)

İlgili mevcut görevler: SB-011, SB-019, SB-020, SB-033, SB-038.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-057 | Gerçek piyasa verisiyle sanal işlemler | TODO |
| TV-058 | Market, limit ve stop emirleri | TODO |
| TV-059 | Stop-loss ve take-profit | TODO |
| TV-060 | Komisyon, spread ve slippage | TODO |
| TV-061 | Walk-forward backtest | TODO |
| TV-062 | İşlem geçmişi ve performans raporu | TODO |
| TV-063 | Pozisyon büyüklüğü hesaplama | TODO |
| TV-064 | Risk-getiri oranı | TODO |

Paket kabul kapısı: Deterministik emir dolumu, piyasa boşluğu ve likidite varsayımları, maliyet ve veri sızıntısı testleri; gerçek emir gönderilmez.

### TV-P09 · Görsel strateji oluşturucu (P2)

İlgili mevcut görevler: SB-020, SB-025, SB-033.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-065 | Kod yazmadan strateji oluşturma | TODO |
| TV-066 | AND/OR koşulları | TODO |
| TV-067 | Gösterge ve fiyat kombinasyonları | TODO |
| TV-068 | Giriş ve çıkış kuralları | TODO |
| TV-069 | Strateji parametre optimizasyonu | TODO |
| TV-070 | Kaydetme ve dışa aktarma | TODO |
| TV-071 | Güvenli, sınırlı strateji çalıştırma | TODO |
| TV-072 | İsteğe bağlı izole Python entegrasyonu | TODO |

Paket kabul kapısı: Sürüm kontrollü şema, deterministik backtest, kaynak limitleri ve güvenlik testleri; keyfi sunucu kodu çalıştırılmaz.

### TV-P10 · Temel analiz ve haberler (P1)

İlgili mevcut görevler: SB-030, SB-041, SB-046.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-073 | Bilanço ve gelir tablosu | TODO |
| TV-074 | Nakit akış tablosu | TODO |
| TV-075 | F/K, PD/DD, ROE ve ROIC | TODO |
| TV-076 | Şirket karşılaştırmaları | TODO |
| TV-077 | KAP bildirimleri | TODO |
| TV-078 | Ekonomik ve temettü takvimi | TODO |
| TV-079 | Haber duygu analizi | TODO |
| TV-080 | Değerleme modelleri | TODO |

Paket kabul kapısı: Dönem, para birimi, yayın tarihi, restatement ve kaynak/lisans doğrulaması; eksik finansal veri açıkça işaretlenir.

### TV-P11 · Mobil deneyim (P0)

İlgili mevcut görevler: SB-002, SB-038, SB-039, SB-040, SB-044.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-081 | Android ve iOS uygulaması | TODO |
| TV-082 | Dokunmatik grafik kontrolü | TODO |
| TV-083 | Ana ekran widget'ları | TODO |
| TV-084 | Push bildirimler | TODO |
| TV-085 | Biyometrik giriş | TODO |
| TV-086 | Çevrimdışı kayıt görüntüleme | TODO |
| TV-087 | Cihazlar arası senkronizasyon | TODO |
| TV-088 | Mobil performans ve erişilebilirlik | TODO |

Paket kabul kapısı: Gerçek Android/iOS cihazlarında grafik, oturum, çevrimdışı, push ve erişilebilirlik E2E; mağaza ön kontrolü ve yayın onayı ayrı.

### TV-P12 · Güvenlik ve yayın altyapısı (P0)

İlgili mevcut görevler: SB-001, SB-002, SB-025, SB-031, SB-032, SB-034, SB-035, SB-036, SB-037, SB-038, SB-042, SB-045, SB-046, DOC-KVKK.

| ID | Kabul hedefi | Durum |
| --- | --- | --- |
| TV-089 | Supabase RLS ve hesap izolasyonu | TODO |
| TV-090 | Yedekleme ve kurtarma | TODO |
| TV-091 | KVKK ve gizlilik politikaları | TODO |
| TV-092 | Veri kullanım lisansları | TODO |
| TV-093 | API kota ve maliyet yönetimi | TODO |
| TV-094 | Monitoring ve hata takibi | TODO |
| TV-095 | Otomatik test ve CI/CD | TODO |
| TV-096 | Sürüm ve Yayın Takibi sayfası | TODO |

Paket kabul kapısı: İki gerçek hesap E2E, geri yükleme, yük/arıza testleri ve yayın lisansı; sürüm sayfası gerçek commit/CI/dağıtım kanıtlarını ve görev durumlarını gösterir, sahte ilerleme üretmez.

### Ürün hedefleri ve yayın fazları

- Ücretsiz, reklamsız temel grafik; 4 eşzamanlı grafik, 25 gösterge, 100+ hazır gösterge, 17+ grafik türü, kalıcı çizimler (cihaz kapasitesine bağlı), 20 takip listesi ve liste başına 1.000 varlık, 100 fiyat/50 gösterge alarmı, 10 portföy × 150 varlık, 10.000+ geçmiş mum, CSV/JSON/PDF dışa aktarma. Bunlar önerilen kapasite hedefleridir; ürün garantisi veya doğrulanmış rakip limitleri değildir. Takip listesi ve dışa aktarma kabulü TV-P07/TV-P12 ile ortak yürütülür; yetki, veri lisansı, yük testi ve sürdürülebilir maliyet ön koşuldur.
- Mevcut Lightweight Charts altyapısını koru; lisans ve atıf şartlarına uy. Advanced Charts ancak uygun kullanım izni teyit edilirse değerlendirilir. Grafik kütüphanesi veri lisansı sağlamaz.
- v8.0 Foundation: mevcut SB ve audit açıkları, güvenli veri, hesaplar, doğrulanmış analiz ve release kapıları. v9.0 Terminal: grafikleri, zaman dilimlerini, veri, göstergeleri, tarama ve alarmları genişlet. v10.0 Quant: Paper Trading, gerçekçi backtest, görsel strateji ve model doğrulama. v11.0+ Global: kapsama ve mobil ekosistem; broker entegrasyonu, özel strateji dili/topluluk ve emir defteri ayrıca kapsamlandırılır. Bunlar planlanan kilometre taşlarıdır, yayın tarihleri değildir.
- Yayın öncesinde SB-046 lisansları, SB-002/034 gerçek hesaplar, SB-036 kimlik bilgisi rotasyonu, DOC-KVKK ve canlı dağıtım/cihaz doğrulaması kapanmadan ürün hazır sayılmaz. Ücretsiz canlı veri ve alarm kapasitesi, sağlayıcı sözleşmeleri ve maliyet testleri olmadan taahhüt edilmez.
- Her uygulama değişikliği için mevcut çalışan özellikleri koru; ilgili regresyon, TypeScript, lint, test, build, smoke, finansal doğruluk ve gerekli canlı kabul kanıtını kaydet. Sürüm ve Yayın Takibi sayfası SB ve TV kapsamlarını ayrı gösterir, TESTED ile VERIFIED ayrımını korur.
