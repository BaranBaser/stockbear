# StockBear kapsam defteri

## Çoklu yatırım aracı kataloğu · 6 Aralık 2026

Taban `58b2c07` (katalog main'e birleşmişti). Ana sayfa yenileme kartı
değişikliği çalışma dalına ayrıca taşındı. Eski portföy, alarm ve takip
depolaması olduğu gibi korunuyor. Yeni varlık kimlikleri tür/piyasa/koda
göre ayrılıyor; Nasdaq anlık görüntüsü yalnız sunucu paketinde okunuyor.
Üst arama ve Piyasa aynı sayfalı arama uç noktasını kullanır.

| Kategori | Kaynakta | İçe aktarılan | Aranabilir önce → sonra | Fiyatı doğrulanan | Geçmişi doğrulanan | Kapsamı doğrulanamayan |
| --- | ---: | ---: | ---: | --- | --- | --- |
| BIST başlangıç listesi | Ölçülemedi | Önceki 614 | 614 → 614 | Ölçülemedi | Ölçülemedi | 614 |
| Nasdaq hisseleri (3.189 adi, 191 ADR, 103 imtiyazlı) | 5.604, ETF dahil ham satır | 3.483 | 0 → 3.483 | Ölçülmedi | Ölçülmedi | NYSE ve NYSE American ölçülemedi |
| Nasdaq BYF | Yukarıdaki dizinde | 1.302 | 0 → 1.302 | Ölçülmedi | Ölçülmedi | Ölçülemedi |
| Değerli metal vadeli serileri | 4 seçili | 4 | 0 → 4 | Ölçülmedi | Ölçülmedi | Spot ve gram/TL fiyatı yok |
| Döviz | 8 seçili | 8 | 0 → 8 | Ölçülmedi | Ölçülmedi | Canlı kur yok |
| Endeks | 3 seçili | 3 | 0 → 3 | Ölçülmedi | Ölçülmedi | Canlı seviye yok |

Nasdaq Trader **Nasdaq Listed** dosyası 4 Aralık 2026 tarihli, erişim
6 Aralık 2026, SHA-256
`78f8fa72a337e91a02c7793ff0cf023a6cb7b7da37659854df4230f3bc197ad0`.
[Yayın koşulu](https://www.nasdaqtrader.com/Trader.aspx?id=symbollookup)
Nasdaq Listed verisini ek lisans koşulu olmadan sunuyor. Anahtarsız bir
istek yapıldı. Test satırları, varant/hak/birim ve güvenle sınıflandırılamayan
kayıtlar çıkarıldı. AAPL, AACG, ABAT, QQQ ayrı ham dosya okumasıyla
karşılaştırıldı. SEC şirket/borsa dizini HTTP 403 verdi. Nasdaq Other Listed
dosyasının yeniden yayın izni doğrulanamadığı için NYSE ve NYSE American
aktarılmadı.

CME, ECB, Nasdaq Indexes, S&P DJI ve Borsa İstanbul için yalnız ürün
tanımları/kodları ve kaynak bağlantıları kaydedildi. Ham piyasa dosyası
ve fiyatlar depoya alınmadı. Gümüş sonucu vadeli seridir; gram/TL
dönüşümü hesaplanmaz. Yeni türler araması fiyat isteği başlatmaz.

`flock /tmp/stockbear-nasdaq-import.lock node scripts/import-nasdaq.mjs sync`
dosyayı doğrulayıp aynı dizinde atomik değiştirir. Aynı kilitle `diff`
ve `rollback` çalışır. Yeni görüntüyü uygulamaya almak için yeniden
derleme gerekir. BIST senkronu kendi dosyasında kalır.

Faz 0 ve Faz 1 kısmi. Yeni türlerin takip listesi entegrasyonu, eski
saklanmış kayıtları yeni kimliğe taşıma, tüm türler için senkron
adaptörleri, NYSE/NYSE American ve 20 sembollük fiyat doğrulaması açık.
Faz 2 fonlar, Faz 3 kripto, Faz 4 Eurobond ve Faz 5 emtia bekliyor.

İlk karşılaştırmada istemci `.output/public/assets` 2.537.846 bayttan
2.545.576 bayta çıktı. Nasdaq anlık görüntüsünün hash'i yalnız sunucu
çıktısında bulundu.

Oturum: 6 Aralık 2026. Hedef depo `BaranBaser/stockbear`, güncel `origin/main` ortak atası `c9c9b304`. Eski `codex/catalog-verification` dalı main'deki güncel auth, backtest, CI ve dağıtım davranışlarını geri aldığı için kullanılmadı. Çalışma dalı `codex/catalog-on-main`; bu dalda yalnız katalog bağlantısı ve gerekli kapsam dosyaları taşındı. Kapsam G01–G05, G06'nın arama koşulu ve bu alanlara ilişkin G19–G20 kontrolleri.

| ID | Gereksinim | Başlangıç bulgusu | Değişiklik/dosya | Test veya ölçüm | Kontrol 1 | Kontrol 2 | Son durum | Kalan engel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| G01 | Yayın kimliği | Render ve Docker tanımı var; canlı adres ve sürüm eşleşmesi belirsiz | `__root.tsx`, `scripts/smoke.mjs`, SSR için `router.tsx` | HTTP durum, içerik ve build kimliği | Yerel üretim çıktısı | Alakasız 200 reddi, grafik isteğinden sonra piyasanın doğru rotası | KISMİ | Doğrulanmış canlı origin ve sürüm |
| G02 | Depo ve sırlar | Hedefte 0 takip edilen dosya; kaynak GitHub adresinde token biçiminde gömülü kimlik bilgisi | `.gitignore` örnek dosyaya izin veriyor | Maskeli yapılandırma ve örnek alan incelemesi | Bilgi ekrana çıkarılmadan kaynak konfigürasyonu tarandı | Firebase istemci değişkenleri örnekte boş | KISMİ | Kullanıcı kaynak token'ı GitHub'dan iptal/yenilemeli; temiz HTTPS veya SSH adresi ve credential helper kullanılmalı. Yerel bulgu kamuya sızıntı kanıtı değildir |
| G03 | Tek katalog ve doğru pay kimliği | Kod listesi ile ekranlardaki örnek liste ayrık; TSKB yanlış ünvanlıydı | `catalog.ts`, `catalog-*.json`, `ai.functions.ts`; kataloğa göre sembol sağlayıcı eşlemesi | 614 başlangıç kodu, 70 ad etiketli | ISIN, şirket ID, sınıf, pazar, statü ve sağlayıcı alanları; bootstrap satırları doğrulanmamış | KAP'tan seçilen örnekler ve aynı şirkette ayrı sınıflar | KISMİ | Tam resmî liste ve doğrulanmış eşlemeler |
| G04 | Resmî senkron ve geçmiş | Etkin liste, korumalı yayın ve geri dönüş yoktu | `scripts/catalog.mjs`; geçici dosya, aynı dosya sisteminde rename, flock, önceki sürüm | İki yazar, yineleme, bozuk/boş/mükerrer kaynak, SIGKILL ve rollback | Durum eşikleri ve kaynaktan kaybolan işlem gören kimlik için red | İzole test dosyası; bozuk adayda eski sürüm okunur | KISMİ | Doğrulanmış haklarla ham resmî format bağlayıcısı, tarihli tam kaynak ve günlük besleme |
| G05 | Fark ve ortak arama | Seçiciler farklı yerel listeler kullanıyordu | `SharePicker.tsx`, piyasa, analiz, AI, grafik, karşılaştırma, screener, takip, alarm, portföy, rapor ve haberler | Eksik kod adıyla çıkıyor; toplam aynıyken yanlış unvan reddediliyor | İki yönlü fark, kimlik, sınıf, sağlayıcı kodu ve bağımsız referans | Kopya tarayıcı verisi; Türkçe ad, eski kod, son sıralarda yer alan kod ve eksik fiyat | KISMİ | Resmî fark ve gerçek sağlayıcı fiyat/geçmiş ölçümü |
| G06 | Fiyatı olmayan pay aranabilsin | Yalnızca fiyat dönen paylar gösterilebiliyordu | `marketRows`, katalog seçicileri, rapor çıktı koruması | Kotasyon servisi engellendiğinde arama | Piyasa ve screener katalogdan başlar | Fiyat yok durumu ve rapor işlemi durumu | KISMİ | Diğer G06 fiyat doğruluğu ve güncellik işleri sonraki oturum |
| G07 | Sağlayıcı dayanıklılığı | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | G03–G05 tamamlanınca |
| G08 | Hesap ve yedek | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | G03–G05 tamamlanınca |
| G09 | Sunucu alarmı | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | G03–G05 tamamlanınca |
| G10 | Ürün dili ve haklar | BIST veri hakkı bu faz için incelendi | Kaynak notları aşağıda | — | — | — | HENÜZ BAŞLANMADI | Geri kalan ürün gereksinimleri oturum dışı |
| G11 | Tarihsel arşiv | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | Sonraki faz |
| G12 | Temel veri ve tarama | Yalnız arama bu oturumda | — | — | — | — | HENÜZ BAŞLANMADI | Sonraki faz |
| G13 | Portföy işlem defteri | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | Parasal kabul şartı aşağıda |
| G14 | Backtest | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | Parasal kabul şartı aşağıda |
| G15 | Model değerlendirme | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | Parasal kabul şartı aşağıda |
| G16 | Pozisyon senaryosu | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | Parasal kabul şartı aşağıda |
| G17 | Android ve PWA | Android hedefi çalışma ağacında doğrulanmadı | — | — | — | — | HENÜZ BAŞLANMADI | Sonraki faz |
| G18 | Simülasyon | Oturum dışı | — | — | — | — | HENÜZ BAŞLANMADI | Sonraki faz |
| G19 | Dokunulan kod ve belgeler | Kopyalanmış kurulum ve eski README | `README.md`, kapsam defteri ve katalog kodu | Node 22, `npm ci`, build RSS | Önceki ve sonraki build | Üretim çıktısı HTTP ile kontrol edildi | KISMİ | Geniş temizlik ve paket ayrıştırma oturum dışı |
| G20 | Yayın kapısı | İlk 45 test, tip ve build geçti; lint 1550 hata/1 uyarı | `catalog.test.ts`, HTTP ve tarayıcı kontrolleri, yerel CI iş akışı | Test, tip, build, lint ve audit | Yerel komutlar | Üretim derlemesine dışarıdan HTTP ve tarayıcı | KISMİ | Depo lint/audit açıkları, uzak CI çalışması ve gerçek fiyatla çıktı doğrulaması |

## Kaynak ve kapsam

[BIST piyasa verileri](https://www.borsaistanbul.com/piyasa-verileri) ile [veri dağıtım koşulları](https://www.borsaistanbul.com/veriler/veri-yayini/borsa-istanbul-veri-dagitim-sozlesmesi) incelendi. Bülten tek başına işlem görmeyen günlerdeki payları kapsadığını kanıtlamaz. Tam listeyi üründe yeniden yayımlama hakkı ve pay bazında tarihli tam dosya doğrulanamadı. `catalog-active.json` etkin resmî anlık görüntü içermiyor.

Bağımsız örnekler 6 Aralık 2026'da incelendi. [TSKB ve ISIN](https://www.kap.org.tr/tr/api/BildirimPdf/1705757#page=4), [İş Bankası dört kodu](https://www.kap.org.tr/tr/sirket-bilgileri/genel/2425-turkiye-is-bankasi-a-s), [A/B/C sınıfları](https://www.kap.org.tr/tr/Bildirim/1258233), [QNBFB → QNBTR, 1 Kasım 2024](https://www.kap.org.tr/tr/Bildirim/1348131), [MEYSU, 13 Ocak 2026](https://kap.org.tr/tr/Bildirim/1541117), [NETGL, 17 Eylül 2026](https://kap.org.tr/tr/Bildirim/1663155) ve [KOZAA/KOZAL kod değişiklikleri](https://www.kap.org.tr/tr/Bildirim/1516560). Örnekler tam referans değildir. Resmî kapsam tarihi, aktif sayısı, eşleşen, eksik, yanlış, fiyatı olmayan ve geçmişi yetersiz sayıları ölçülemedi. Yerel testlerde aday ve ayrı referans dosyasının SHA-256 özeti hesaplanır. Resmî ham dosya özeti mevcut değil.

## Yerel senkron ve geri dönüş

Kaynak hakkı doğrulandıktan sonra, tam enstrüman dökümünü ve farklı çıkarım yoluyla hazırlanan bağımsız tam referansı depo dışında saklayın. Üretimden önce açık ekstre ve resmî indirme dosyasının tarihi ve izin veriliyorsa SHA-256 özetini arşivleyin.

- Aday JSON üst alanları `date` (YYYY-MM-DD), `source` (resmî HTTPS) ve `rows`. Her satır `kind`, `id` (ISIN), `companyId`, `symbol`, `name`, `shareClass`, `market`, `sector`, `currency`, `status`, `yahooSymbol` ve isteğe bağlı `aliases` içerir. Eski kod girdisi `symbol`, `from` ve dahil son gün olan `until` alanlarını taşır. Bilinmeyen alanlarda şemanın izin verdiği `null` kullanılır. Önceden katalogda bulunan payın kaynakta bulunmaması bir kot dışı kalma kararı değildir ve yayını durdurur.
- UTF-8 TSV bağımsızlığı aday ayrıştırıcıdan ayrı sağlanır. İlk satır tarih, izleyen satırlar başlıksız kod, ISIN, sınıf ve tam unvan. Geçici durdurulan ama kotta kalan payları dahil edin. Eksik sınıf boş TSV alanıdır.
- `npm run catalog -- dry-run /izinli/aday.json /izinli/referans.tsv` yerel doğrulamadır. `sync` aynı iki dosyayı alır ve yalnızca doğrulandıktan sonra etkin dosyayı atomik değiştirir. Linux `flock` gereklidir. Günlük iş dosyaları hazırladıktan sonra bu komutu çağırabilir. Yayımlanmış uygulama doğrulanmış etkin dosyayla yeniden derlenerek güncellenir.
- `npm run catalog -- diff /izinli/referans.tsv` etkin kopyayı karşılaştırır. `npm run catalog -- rollback` hemen önceki dosyayı geri getirir. Yerel geçmişte eski görüntüler kaynak ve referans özetleriyle `catalog-active.json.history/` altında tutulur. Dağıtılmış kodun geri alınması önceki derlemenin yeniden kullanılmasıyla yapılır.
- Eski takip, alarm ve portföy değerleri okunurken yeniden yazılmaz. Kesin eşleşmeler arayüzde güncel koda çözümlenir. Belirsiz veya bilinmeyenler eski değerleriyle kalır. Yeni doğrulanmış pay seçimleri ISIN ile saklanır. Eski uygulama sürümüyle geri dönüş öngörülüyorsa tarayıcı depolamasının önceki kopyasını ayrıca saklayın.

## Sonraki finans fazının kabulü

G13–G16 için parasal hassasiyet ve yuvarlama kuralı, kısmi satış, komisyon, temettü, küsurat ve farklı para birimi için elle hesaplanmış beklenen sonuçlarla doğrulanacak.

## Kontrol 1

- `npm ci`, `npm test` (51 test), `npm exec -- tsc --noEmit`, yeni katalog/komut/test dosyaları ile yönlendiricinin ESLint kontrolü ve `npm run build` başarılı. Paket kilit dosyası kaynak kopyayla aynı.
- `npm run lint` başlangıçta 1550, sonda 1548 hata ve her iki aşamada 1 uyarı. Depo lint kapısı açık. `npm audit --omit=dev --audit-level=high` 29 bulgu bildirdi (8 kritik, 14 yüksek). Yerel paket ve kaynak taramasında kontrol edilen token/özel anahtar biçimlerinden eşleşme çıkmadı. Bu sınırlı tarama, kaynak uzak adresindeki bulgudan ayrıdır.
- Üretim derlemesi tepe RSS başlangıçta 963.016 KiB ve sonda 1.146.804 KiB. Ölçümler tek koşu. PDF ve grafik bağımlılıkları ayrıştırılmadı. Mevcut PWA glob uyarısı sürüyor. Canlı sürüm ve uzak CI doğrulanmadı.
- İncelenen değişiklikler: `.gitignore`, `.github/workflows/catalog.yml`, `README.md`, `package.json`, `docs/stockbear-kapsam.md`, `scripts/{catalog,catalog-browser,smoke}.mjs`, `src/router.tsx`, `src/components/{AppShell,SharePicker}.tsx`, `src/lib/{catalog,catalog-active,catalog-seed,ai.functions,market-data,storage,useLivePrice}`, `src/lib/__tests__/catalog.test.ts` ve `src/routes/{__root,ai,alarm,analiz,grafik,haberler,karsilastir,piyasa,portfoy,rapor,screener,takip}.tsx`.

## Kontrol 2

`VITE_STOCKBEAR_BUILD_ID=catalog-local npm run build` ardından `HOST=127.0.0.1 PORT=3187 npm start`. `node scripts/smoke.mjs http://127.0.0.1:3187 catalog-local` gerçek yerel uygulamayı doğruladı. Başka bir uygulamadan taklit 200 yanıtı reddedildi. Tarayıcıda ortaya çıkan SSR yönlendirme sızıntısı, [istek başına yönlendirici](https://tanstack.com/start/latest/docs/framework/react/guide/routing) ile düzeltildi ve önce grafik isteği atıldıktan sonra piyasa rotası tekrar doğrulandı.

Chromium'u geçici bir profille `--remote-debugging-port=9287` üzerinde açıp `node scripts/catalog-browser.mjs` çalıştırın. 390 px ekran ve bloklanan kotasyon istekleriyle global arama, piyasa, analiz, grafik, AI, karşılaştırma, screener ve rapor sonuçları doğrulandı. Takip, portföy ve alarmda belirsiz kopya kayıtlar görünür kaldı. Rapor seçildiğinde fiyat/geçmiş eksikliğinde iki indirme düğmesi devre dışı kaldı. Gerçek kotasyonla PDF/PNG ve CSV içerik doğruluğu ölçülmedi.

Oturumun sonraki ilk komutu, izinli iki dosya hazır olduğunda `npm run catalog -- dry-run /izinli/aday.json /izinli/referans.tsv`.
