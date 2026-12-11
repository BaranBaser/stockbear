# Master denetim kaydı

Başlangıç: 7 Aralık 2026 · `c560b33812c8f7f0701071c48949f7eeb98596dd` · 7.1.4 · [PR #3](https://github.com/BaranBaser/stockbear/pull/3). [SB görev kaydı](TASK_REGISTER.md) bağımsız olarak geçerlidir. Aşağıdaki eşleme bir SB görevini kapatmaz. TODO satırları yalnızca kapsam envanteridir. DONE için her alt ölçüte doğrulama gerekir.

| ID | Denetim | İlgili SB | Durum | Kanıt veya engel |
| --- | --- | --- | --- | --- |
| 1.1 | AI güveni (`AiAnalysisResult`) | SB-010, SB-011, SB-012, SB-020 | IN_PROGRESS | Kronos eğitim ve ±%2 işlem iddiaları kaldırıldı. Yerel tarayıcıda Kronos kapalıyken dahili göstergeler, risk metni ve geçmiş tahmin testi görüldü. Harici performans ve eğitim kapsamı doğrulanmadı. |
| 1.2 | Kronos (`ai.functions`) | SB-013 | IN_PROGRESS | Sunucu yapılandırması, OHLC ve ufuk doğrulaması, bir tekrar, zaman aşımı ve süreç içi devre kesici. Canlı servis ve sağlık kontrolü açık. |
| 1.3 | Alarmlar (`alarm.tsx`) | SB-021, SB-022 | IN_PROGRESS | Yerel PostgreSQL'de scheduler yetkisi ve aynı alarm/fiyat zamanı mükerrer kayıt engeli test edildi. Cron, teslimat ve kapalı sekme açık. |
| 1.4 | Bulut verisi (`local-data`, `storage`) | SB-001, SB-002, SB-003, SB-031, SB-032 | IN_PROGRESS | Sahiplik, çapraz CRUD, revision ve anonim erişim engeli yerel PostgreSQL'de JWT fixture ile test edildi. Gerçek Supabase hesapları, istemci eşitlemesi ve migrasyon onayı açık. |
| 1.5 | Auth hatası | SB-001, SB-034 | IN_PROGRESS | Hesap kapsamı açılmadan Supabase getUser ve ID eşleşmesi; geçici hatada açık seçimle ayrı misafir kapsamı. Birim ve entegrasyon fixture'ları; gerçek iki hesap ve e-posta akışları açık. |
| 1.6 | Katalog tarihleri | SB-004, SB-006, SB-045 | IN_PROGRESS | Nasdaq ve varsa BIST görüntüsü kaynak tarihi, sağlayıcı fiyat zamanından ayrı gösteriliyor. Tarihsiz referanslar bilinmiyor; 30 günlük eski katalog uyarısı. Ayrı verifiedAt kaydı ve resmî BIST görüntüsü açık. |
| 1.7 | Açık mum | SB-015, SB-022 | IN_PROGRESS | Ortak tamamlanmış mum filtresi: 2026 BIST ve ABD tatil/yarım gün takvimi, İstanbul/New York saat dilimi, BTC UTC, belirsiz gece seansında sağlayıcı kapanış/sonraki mum kanıtı. Alarm, oluşturulmadan önceki fiyatı tetiklemez. Diğer takvim yılları ve canlı sağlayıcı sözleşmesi açık. |
| 1.8 | Yahoo (`market-feed`) | SB-015, SB-024, SB-046 | BLOCKED | Ticari kullanım, saklama ve dağıtım hakları için sağlayıcı kararı ve doğrulanmış lisans gerekli. |
| 1.9 | Güvenlik başlıkları (`server-policy`) | SB-035 | IN_PROGRESS | SSR nonce, HTTPS HSTS, Permissions-Policy, COOP/CORP ve self-host Inter. Gerçek Supabase OAuth ve cihaz PWA/TWA akışları açık. |
| 1.10 | API koruması | SB-023, SB-024, SB-025 | IN_PROGRESS | TanStack /_serverFn GET ve URL sınırı, sınırlı süreç içi istemci bütçesi/eşzamanlılık. Dağıtık ve hesap bazlı sınır, kuyruk ve maliyet bütçesi açık. |
| 2.1 | Master sembol/sektör (`market-data`, `SECTOR_MAP`) | SB-004, SB-005, SB-006 | TODO | — |
| 2.2 | `useBistData`/`latestQuoteDay` | SB-014, SB-023 | DONE | Ana sayfa, sektör özeti ve Piyasa sıralamaları son İstanbul veri gününü ortak kullanır. Tümü görünümü eski kayıtları işaretleyerek korur. Karışık gün regresyonu ve tarayıcı sıralaması geçti. |
| 2.3 | `asset-history` | SB-005, SB-007, SB-014, SB-015 | DONE | Yahoo kimliği katalog sembolü, borsa eş adı, varlık türü ve para birimiyle doğrulanır. Uyuşmazlık fiyat ve geçmişe giremez. Canlı metadata, regresyon ve yerel THYAO/QQQ grafiği doğrulandı. |
| 2.4 | `ai.functions` | SB-005, SB-023, SB-026 | TODO | — |
| 2.5 | `resolveStoredShare` KOZAA/KOZAL | SB-004, SB-005 | TODO | — |
| 2.6 | `returns`/`ml.engine` | SB-008, SB-009, SB-027 | TODO | — |
| 2.7 | `HomeMarketStatus` | SB-022, SB-045 | TODO | — |
| 2.8 | `AiAnalysisResult` | SB-013 | IN_PROGRESS | Desteksiz / yapılandırılmamış Kronos paneli gizleniyor. Tarayıcı ve sağlayıcı durumlarının kapsamlı testi açık. |
| 2.9 | `analiz` | SB-007, SB-013 | IN_PROGRESS | Ortak analiz BIST dışı Kronos çağrısı yapmıyor. Dahili ensemble bağlı. |
| 2.10 | `backtest`/walk-forward | SB-011, SB-012, SB-019, SB-020 | TODO | — |
| 2.11 | `ml.engine` risk | SB-008, SB-010, SB-012, SB-020 | TODO | — |
| 2.12 | `portfoy` | SB-014, SB-017, SB-018 | TODO | — |
| 2.13 | `screener` | SB-026 | TODO | — |
| 2.14 | `karsilastir` | SB-007, SB-027 | TODO | — |
| 2.15 | `simulasyon`/`simulation` | SB-007, SB-033 | TODO | — |
| 2.16 | `rapor`/`report-capture`/`report-raster` | SB-028, SB-029 | TODO | — |
| 2.17 | `SettingsPage/DataSettings` | SB-001, SB-002, SB-003, SB-031, SB-032 | TODO | — |
| 2.18 | `__root`/`AppShell` | SB-044 | TODO | — |
| 2.19 | sitemap/robots | SB-039, SB-045 | TODO | — |
| 2.20 | merkezi route metadata | SB-044, SB-045 | TODO | — |
| 2.21 | PWA kalıntıları | SB-039, SB-040 | IN_PROGRESS | Manifest, ikonlar, kontrollü servis çalışanı ve güncelleme bildirimi. Eski worker geçişi ve cihaz kurulumu gerçek cihazda açık. |
| 2.22 | Test kapsamı | SB-001, SB-034, SB-038 | TODO | — |
| 2.23 | CI lint | SB-037, SB-038 | IN_PROGRESS | Tüm repo anlamsal lint CI'a eklendi. Tam biçim denetiminde kalıtsal borç var. |
| 2.24 | Git/deploy | SB-035, SB-045 | IN_PROGRESS | Vercel production alias kaydı doğrulandı. 7d95738 Netlify deploy API: state=error, summary=unavailable; build API 401, gerçek hata satırı görünmüyor. Netlify kontrolü aktif. |
| 2.25 | Dirty tree | SB-045 | DONE | Başlangıç git status: yalnız kullanıcı HANDOFF.md değişikliği. package.json/lock 7.1.4, yerel ve uzak çalışma dalı c560b33. Kullanıcı dosyası stage dışı. |
| 3.1 | SharePicker | SB-038, SB-044 | TODO | — |
| 3.2 | Takvim | SB-044 | TODO | — |
| 3.3 | Haberler | SB-030, SB-044, SB-046 | TODO | — |
| 3.4 | Takip | SB-005, SB-007, SB-014 | TODO | — |
| 3.5 | Kullanıcı hataları | SB-044 | TODO | — |
| 3.6 | Üretimde console.warn/error (raporda 12 konum) | SB-035, SB-036, SB-042 | TODO | — |
| 3.7 | Analiz | SB-023, SB-043 | TODO | — |
| 3.8 | Grafik | SB-038, SB-044 | TODO | — |
| 3.9 | WCAG | SB-038, SB-044 | TODO | — |
| 3.10 | Merkezi formatters | SB-018, SB-044 | TODO | — |
| 3.11 | Sinyal yanında görünür risk/öneri değildir açıklaması, ilk kullanım bilgilendirmesi, uygun kalıcı uyarı | SB-011, SB-012, SB-044 | TODO | — |
| 3.12 | Ortak Empty/Error/LoadingState | SB-014, SB-044 | TODO | — |
| 3.13 | Mobil | SB-038, SB-040, SB-044 | TODO | — |
| 3.14 | Ölü kod/state/import | SB-026, SB-043 | TODO | — |
| 3.15 | package.json | SB-037 | TODO | — |
| 3.16 | React 19.2/Vite 8/Nitro beta/Tailwind 4.2/Node24 risk matrisi | SB-037 | TODO | — |
| 3.17 | build.mjs 400MB heap | SB-037, SB-042 | TODO | — |
| 3.18 | Recharts/html2canvas/jsPDF/Lightweight Charts | SB-023, SB-043 | TODO | — |
| 3.19 | `market-feed`/`asset-catalog.server`/`catalog-signals.server` 30s ve instance cache | SB-023, SB-024 | TODO | — |
| 3.20 | Tarama concurrency 4, BIST geniş sorgu | SB-023, SB-024, SB-025 | TODO | — |
| 3.21 | Yerel düz JSON finansal/kişisel kayıt | SB-001, SB-002, SB-035 | TODO | — |
| 3.22 | KVKK/GDPR | DOC-KVKK | TODO | — |
| 3.23 | Bildirim izni | SB-021, SB-022 | TODO | — |
| 3.24 | Alarm sembolü | SB-005, SB-021, SB-022 | TODO | — |
| 3.25 | HomeMarketStatus/MarketDataStatus | SB-022, SB-042, SB-044 | TODO | — |
| 4.1 | Takvim ve diğer listelerde key={i} yerine stabil ID. | SB-038, SB-044 | TODO | — |
| 4.2 | robots.txt | SB-035, SB-045 | TODO | — |
| 4.3 | Sitemap | SB-039, SB-045 | TODO | — |
| 4.4 | offline.html'i aktif PWA fallback ile entegre et, kullanılmayan kalıntıları güvenle temizle. | SB-039 | DONE | Önceki unregister kodu değiştirildi. Yerel tarayıcıda sunucu durdurulunca doğrudan Portföy adresinde genel offline sayfa göründü. Worker yalnız kendi eski cache sürümlerini temizler. |
| 4.5 | ~210KB stockbear-logo.png | SB-040, SB-044 | TODO | — |
| 4.6 | SVG favicon, apple-touch-icon ve manifest ikonları | SB-039, SB-040 | TODO | — |
| 4.7 | HANDOFF.md sahipliğini doğrula, ekip için tek gerçek kaynak, uygun commit veya gitignore | SB-045 | BLOCKED | Mevcut HANDOFF.md kullanıcı değişikliği; sahiplik ve taşıma yetkisi bekleniyor. |
| 4.8 | README | SB-003, SB-045, SB-046 | TODO | — |
| 4.9 | package-lock.json | SB-037 | TODO | — |
| 4.10 | 7.1.3 referansını doğrula | SB-037, SB-045 | TODO | — |
| 4.11 | Dil standardı | SB-044, SB-045 | TODO | — |
| 4.12 | Davranış odaklı test isimleri, kritik akışa göre gruplama. | SB-038 | TODO | — |
| 4.13 | SSR h3 swallowed error | SB-035, SB-042 | TODO | — |
| 4.14 | error-page | SB-035, SB-044 | TODO | — |
| 4.15 | formatYfSymbol | SB-004, SB-005 | TODO | — |
| 4.16 | scanInput Zod unwrap/optional dolaylı şemasını açık ve testli yap | SB-023, SB-026 | TODO | — |
| 4.17 | Merkezi Intl.NumberFormat('tr-TR') yüzde/ondalık testleri. | SB-018, SB-038 | TODO | — |
| 4.18 | Geçerli manifest ve root link | SB-039, SB-040 | TODO | — |
| 4.19 | Tam OG/Twitter/canonical metadata (2.20 ile ortak). | SB-044, SB-045 | TODO | — |
| 4.20 | Form hata/yükleme/durum değişimlerinde uygun aria-live/role. | SB-038, SB-044 | TODO | — |
| 5.1 | Değer önerisi | SB-010, SB-011, SB-012, SB-013 | TODO | — |
| 5.2 | Yeni yatırımcı/aktif trader/uzun vadeli portföy takipçisi hedeflerini karşılaştır | SB-044, SB-045 | TODO | — |
| 5.3 | Investing/TradingView/Matriks/KAP/broker karşılaştırması | SB-041, SB-045, SB-046 | TODO | — |
| 5.4 | Gelir ve maliyet | SB-024, SB-025, SB-045, SB-046 | TODO | — |
| 5.5 | BIST/Yahoo/HF Space/haber ve tüm kaynaklar için lisans, yeniden dağıtım, ticari kullanım, attribution, cache/derived data hakları ve mali… | SB-006, SB-015, SB-046 | BLOCKED | SB-046: yayın hakları ve sözleşmeler doğrulanmadı. |
| 5.6 | SPK ve hedef ülke regülasyonu | DOC-KVKK | BLOCKED | Hukuki yorum ve işletmeci onayı gerekli; resmî kaynak incelemesi açık. |
| 5.7 | Onboarding | SB-003, SB-044 | TODO | — |
| 5.8 | Retention | SB-021, SB-030, SB-044 | TODO | — |
| 5.9 | İçerik | SB-016, SB-030, SB-041, SB-046 | TODO | — |
| 5.10 | Portföy derinliği | SB-008, SB-016, SB-017, SB-018 | TODO | — |
| 5.11 | Mobil/PWA | SB-039, SB-040 | IN_PROGRESS | Yerel PWA ve Android origin ön kontrolü var. Cihazlar ve mağaza dağıtımı açık. |
| 5.12 | Türkçe varsayılan, İngilizce ve genişletilebilir i18n, locale/currency/timezone/çeviri fallback | SB-044 | TODO | — |
| 5.13 | Sosyal kanıt | SB-044, DOC-KVKK | TODO | — |
| 5.14 | Her veri noktasında gerçek source/asOf/delay/quality/coverage, metodoloji, stale/unknown | SB-014, SB-015, SB-022, SB-046 | TODO | — |
| 5.15 | Destek | SB-042, SB-044, DOC-KVKK | TODO | — |

## Yayın kapıları

| Kapsam | Durum | Kanıt veya engel |
| --- | --- | --- |
| G · Web | IN_PROGRESS | Vercel API, `stockbear-theta.vercel.app` için production dağıtımını `58b2c07` olarak doğruladı. Önizlemeler ayrı. Eski alan adı atıfları, gerçek e-posta teslimi ve iki hesaplı test açık. |
| G · PWA | IN_PROGRESS | Manifest, aktif servis çalışanı, güncelleme bildirimi ve genel offline sayfa mevcut. Gerçek cihaz kurulumu, kişisel yerel offline iş akışları ve kuyruk açık. |
| H · Android/Play | BLOCKED | CI’da HTTPS manifest, yönlendirmesiz Digital Asset Links, paket ve imza eşleşmesi fixture ile test ediliyor. APK/AAB henüz üretilmedi. Kalıcı HTTPS origin ve package kimliği onayı, gerçek imza sertifikası, Play hesabı ve cihaz testleri gerekiyor. Resmî [hedef API](https://support.google.com/googleplay/android-developer/answer/11926878) yeni telefon uygulamaları için API 36, uygun yeni kişisel hesaplarda [kapalı test](https://support.google.com/googleplay/android-developer/answer/14151465) 12 test kullanıcısı ve kesintisiz 14 gün gerektiriyor. [Tek seferlik kayıt ücreti](https://support.google.com/googleplay/android-developer/answer/6112435) 25 ABD doları; bu çalışma kapsamında ödeme yok. |
| I · Veri ve hukuk | IN_PROGRESS | RLS migration'ı ağsız yerel PostgreSQL'de çalıştı. Gerçek hesaplar, senkron, arka plan teslimatı, hesap silme ve yasal yayın onayları açık. |
| J · Doğrulama | IN_PROGRESS | 95 benzersiz kaynak ID ve 46 SB kaydı eşlendi. Tip, anlamsal lint, birim testleri, yerel RLS, build ve 15 sayfalık smoke uygulandı. Biçim denetimi başlangıç commit'inde de başarısız. Uygulama ve yayın ölçütleri açık. |

Kalan P0: 1.7'de yeni takvim yılları ve sağlayıcı doğrulaması; 1.9'da gerçek auth/PWA akışları; 1.10'da paylaşılan limiter ve kuyruk; 1.3–1.5'te gerçek hesap ve teslimat. Takvim kaynakları: [BIST tatilleri](https://www.borsaistanbul.com/resmi-tatil-gunleri), [BIST işlem saatleri](https://www.borsaistanbul.com/piyasalar/pay-piyasasi/islem-saatleri), [Nasdaq](https://www.nasdaq.com/holidayandtradinghours), [NYSE](https://www.nyse.com/trade/hours-calendars). Sıradaki bağımsız P1: 2.4, eski sembol yollarını merkezi sağlayıcı adaptörüne taşı.
