# StockBear

StockBear, BIST ve uluslararası yatırım araçlarını aramak, fiyat geçmişini incelemek, teknik sinyalleri karşılaştırmak ve takip listesi oluşturmak için geliştirilmiş bir finansal analiz betasıdır. Katalog kapsamı, bağlı fiyat kaynağı ve her aracın desteklediği varlık türleri aşağıda ayrı gösterilir.

## Hızlı başlangıç

Node.js **24.x** ve npm gerekir.

```bash
npm ci
npm run dev
```

[Yerel geliştirme adresini açın](http://localhost:3000). Üretim derlemesini yerelde denemek için:

```bash
npm run build
HOST=127.0.0.1 PORT=3000 npm start
```

PowerShell'de port ve adresi `$env:PORT='3000'; $env:HOST='127.0.0.1'` ile ayarlayabilirsiniz. TanStack Start sunucu fonksiyonları ve Nitro çalıştırıcısı gerekir. Yalnız `.output/public` klasörüyle tam uygulama çalışmaz.

## Uygulamayı deneme

1. Ana sayfada yatırım aramasına **AAPL** veya **altın** yazın. Sonuçta varlığın borsasını, türünü ve para birimini kontrol edin.
2. **AI Karar Motoru → Sinyal Analizi** bölümünde **Nasdaq** veya **Değerli metaller** evrenini seçin. **Tara** ile bir sayfa hesaplanır. İsterseniz NVDA, GC veya SI ile aramayı daraltın. AL, SAT ve BEKLE sonuçları ayrı filtrelenebilir.
3. Hesaplanmış bir sinyalin sembolüne tıklayın. Açılan sayfada **Analizi başlat** düğmesi tekil ensemble analizini çalıştırır.
4. **Teknik Grafik** ekranında AAPL veya altını seçin. Zaman aralığını değiştirin ve SMA, EMA, Bollinger, RSI veya hacim katmanını açın.
5. **Karşılaştır → Çoklu varlık karşılaştırması** bölümünde AAPL, NVDA, THYAO ve QQQ seçin. Grafikte ortak işlem günleri 100 başlangıç seviyesine normalleştirilir. Varlıkların son fiyatları kendi para biriminde gösterilir.
6. **Takibe ekle** ile bir katalog varlığını saklayın. Takip sayfasını yenilediğinizde kayıt aynı tarayıcı ve oturum kapsamında görünür.

## Ekranlar ve desteklenen işlemler

| Ekran | Mevcut davranış |
| --- | --- |
| Ana Sayfa ve Piyasa | Kalıcı katalog kimliğiyle keşif, BIST piyasa özeti, filtrelenebilir fiyat tablosu, sağlayıcı zamanları ve kısmi veri durumları. Piyasa bölümünde de ortak sinyal tablosu bulunur. |
| Sinyal Analizi | Katalog evreni ve arama ile sayfalı hafif teknik tarama. Ham ve nihai karar, kapanış, veri tarihi, birim, mum ve gösterge sayısı. Veri hatası, yöntem desteği olmayan kayıt ve yetersiz geçmiş ayrı gösterilir. |
| AI Karar Motoru | BIST, uygun Nasdaq hissesi ve BYF, metal vadeli serileri ve Bitcoin için günlük fiyatlardan teknik değerlendirme ve ensemble projeksiyonu. Veri kaynağı, gözlem sayısı ve puan katkıları gösterilir. |
| Varlık Analizi ve Teknik Grafik | BIST analiz ekranı teknik göstergeler içerir. Katalog analizi fiyat geçmişini ve ilgili araçlara geçişi sunar. Teknik Grafik, sağlayıcı OHLC verisi bulunan katalog varlıklarında ortak mum grafiğini, SMA, EMA, Bollinger, RSI ve hacim katmanlarını kullanır. |
| Karşılaştırma | Eski hisse radar görünümü ve en fazla dört araçla çoklu karşılaştırma. Çoklu grafikte ortak tarih aralığı ve yerel para biriminde yüzde getiri kullanılır. |
| Takip Listesi | BIST kodları ve BIST dışı katalog kimlikleri yerelde saklanır. Katalog kartından analiz ve grafiğe gidilebilir. |
| Portföy | TRY değerlenebilen BIST pozisyonlarında adet, ortalama maliyet, kâr/zarar, sektör dağılımı ve CSV. Risk hesabı ortak getiri aralıklarını kullanır. |
| Screener, Alarm ve Rapor | BIST tarama ve filtreleri, sayfa açıkken çalışan fiyat alarmları, hisse analiz raporu PNG/PDF dışa aktarma. |
| Simülasyon | Uygun katalog varlıkları için gerçek günlük kapanış serisi. Ayrı alım-satım pratiği, kurgusal fiyat senaryosunu açıkça etiketler. |
| Haber, Takvim ve Ayarlar | Sağlayıcı/publisher kaynaklı haber ve takvim; hesap, güvenlik, tema, hareket tercihi, bildirimler ve yerel yedek. |

## Katalog ve veri kaynakları

| Varlık sınıfı | Aranabilir kayıt | Kaynak veya bağlanan seri |
| --- | ---: | --- |
| BIST payı | 614 | Yerel başlangıç kataloğu, Yahoo Finance `.IS` eşlemesi |
| Nasdaq hissesi | 3.483 | Nasdaq Trader Nasdaq Listed, uygun Yahoo Finance eşlemesi |
| Nasdaq BYF | 1.302 | Nasdaq Trader Nasdaq Listed, uygun Yahoo Finance eşlemesi |
| Değerli metal vadelisi | 4 | CME ürün tanımları, Yahoo `GC=F`, `SI=F`, `PL=F`, `PA=F` |
| Döviz çifti | 8 | ECB temelli katalog kimlikleri |
| Endeks | 3 | Nasdaq, S&P DJI ve Borsa İstanbul tanımları |
| Kripto | 1 | Bitcoin katalog kimliği ve Yahoo `BTC-USD` serisi |
| Türkiye fonu | 1 | KAP, TCD |
| Eurobond | 1 | LuxSE, `US900123DD96` |
| **Toplam** | **5.417** | Aranabilir kimlik sayısı |

Nasdaq listesi 4 Aralık 2026 tarihli. Kaynak, filtreler ve dosya özeti [Belgeler](#belgeler) bölümünde listelenir.

Metal kayıtları **USD/troy ons** olarak gösterilen vadeli serilerdir. Gram/TL, spot ve vadeli kontrat ayrı ürünlerdir. Bitcoin fiyat serisinin gösterilen sağlayıcısı Yahoo Finance'tır. Fiyat, mum veya referans kayıtlarının tamamı için piyasa kapsaması iddia edilmez.

Eksik hacim, gün içi aralık, 52 haftalık aralık ve sağlayıcıdan gelmeyen diğer opsiyonel değerler ayrı gösterilir. Hacim sıfırsa sıfır olarak korunur. Hacim yoksa OBV veya VWAP uydurulmaz. Piyasa Özeti, fiyatı bulunan hisse satırlarında sağlayıcının fiyat zamanını (`asOf`) İstanbul saatiyle gösterir. Yenilenemeyen bir satırda önceki fiyat tutuluyorsa aynı zaman korunur ve “Yenilenemedi” etiketi eklenir. Ana sayfadaki “Son güncelleme” başarılı sorgu zamanıdır. Sağlayıcının endeks ve kur fiyat zamanları veri bilgisi düğmesinden görülebilir.

## Analiz ve hesaplama yöntemleri

- **Toplu teknik sinyal.** En az 50 geçerli günlük mum, hafif teknik puan ve volatilite filtresi kullanır. Sayfada 12 kayıt, istek başına dört paralel sağlayıcı çağrısı ve kısa süreç içi önbellek vardır. Başarısız kayıt sonuçta kalır. Aynı sayfa yeniden taranabilir.
- **Tekil AI.** Ridge Regression, Momentum, Mean Reversion ve EMA projeksiyonları birleştirilir. Ham teknik puan, gösterge katkısı, risk kuralı ve nihai karar ayrı gösterilir. Hisse ve metal serileri için 252, Bitcoin için 365 günlük yıllıklandırma varsayılır. Tahmin ufku serinin gözlem adımıdır.
- **Göstergeler ve risk.** RSI Wilder yöntemiyle hesaplanır. Sabit seride 50, yetersiz geçmişte eksik sonuç gösterilir. Portföy volatilitesi, aynı başlangıç ve bitiş tarihlerine sahip getiri aralıklarının ağırlıklı örneklem varyansından elde edilir.
- **Karşılaştırma.** Ortak kapanış tarihleri kullanılır. Her seri aynı başlangıç tarihinde 100’e çekilir. Grafik kur dönüşümü veya toplam getiri varsaymaz.
- **Geçmiş test ve Kronos.** Mevcut hisse akışında geçmiş test, her tahmin anında yalnız o tarihe kadar bilinen veriyi kullanır. İşlem maliyeti, kayma, vergi ve temettü dahil değildir. Kronos ayrı harici servistir. Dahili ensemble çalışması Kronos'a bağlı değildir.
- **Tahmin yorumu.** Teknik puan başarı olasılığı değildir. Projeksiyon bantları sezgiseldir. Yeterli değerlendirme örneği olmayan ufuklarda hata puanı üretilemez. Sonuçlar yatırım tavsiyesi değildir.

| Teknik Grafik katmanı veya tarama | İlk sonuç için en az geçerli mum |
| --- | ---: |
| SMA 20 | 20 |
| SMA 50 | 50 |
| EMA 12 | 12 |
| Bollinger (20) | 20 |
| Wilder RSI (14) | 15 (14 kapanış değişimi) |
| Toplu teknik sinyal | 50 günlük mum |

Tablo, Teknik Grafik katmanlarının çizime başladığı noktayı ve toplu taramanın kabul eşiğini gösterir.

## Hesap, gizlilik ve yerel kayıtlar

| Değişken | Kullanım |
| --- | --- |
| `VITE_SUPABASE_URL` | Hesap işlemleri için Supabase proje adresi |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yayınlanabilir istemci anahtarı |
| `VITE_AUTH_EMAIL_READY` | Gerçek e-posta teslimi ve yönlendirmeler doğrulanınca `true`. Varsayılan `false`. |

`.env.example` kökteki yapılandırma şablonudur. `VITE_` değişkenleri istemciye açıktır. Supabase servis rolü, gizli anahtar veya SMTP parolası için kullanılmaz.

Portföy, takip, alarmlar ve alarm geçmişi bu tarayıcıda misafir veya giriş yapılan hesap alanında saklanır. Hesap belirlenene kadar kayıtlar gösterilmez. Hesap değişince eski finansal sorgu önbelleği temizlenir. Bu yerel ayrım, cihazı yöneten kişiye veya aynı kaynağın JavaScript koduna karşı şifreli bir kasa sağlamaz.

**Ayarlar → Veri ve yedekler** bölümünden etkin kaydın JSON yedeği alınabilir. Eski, sahibi bilinmeyen kayıtlar korunur. Bunları ayrı yedekleyebilir veya açık onayla, dolu olmayan hedef kayıt grubuna kopyalayabilirsiniz. Kayıt sıfırlama etkin hesap/misafir alanını hedefler. Yedeklere parolalar ve oturum anahtarları dahil edilmez.

### Yasal ve veri sorumlusu

- **Veri sorumlusunun adı veya ticaret unvanı:** [DOLDURULACAK]
- **Veriyle ilgili başvurular için iletişim:** [DOLDURULACAK]
- **KVKK aydınlatma metni bağlantısı:** [DOLDURULACAK]

Bu alanların doğrulanması ve yayımlanması `DOC-KVKK` göreviyle izlenir.

## Mimari ve test

- **UI ve sunucu:** React 19, TanStack Start/Router, Vite, Nitro, Tailwind CSS.
- **Veri ve hesaplama:** `src/lib/asset-catalog*`, `asset-history.server.ts`, `catalog-signals.server.ts`, `market-feed.ts`, `ml.engine.ts`.
- **Grafik, rapor ve depolama:** Lightweight Charts, Recharts, html2canvas, jsPDF, Supabase Auth, tarayıcı depolaması.
- **Dağıtım:** GitHub Actions ve Vercel. Docker ve Render alternatifleri de bulunur.

```bash
node scripts/check-secrets.mjs
npx tsc --noEmit
npm run lint:check
npm test
npm audit --audit-level=moderate
npm run build
npm run smoke
```

V6 katalog fazı (Aralık 2026) için test, tip kontrolü, lint, audit, build ve smoke geçti. Tarayıcıda Nasdaq ve metal taraması, gümüş ve Bitcoin AI sonucu, AAPL, altın ve THYAO mum grafiği doğrulandı. Güncel sayılar ve doğrulama kanıtları [Belgeler](#belgeler) bölümündeki `TEST_EVIDENCE.md` ve `BROWSER_VERIFICATION.md` dosyalarındadır.

## Belgeler

| Konum | Belge ve amacı |
| --- | --- |
| Depo kökü | [`.env.example`](.env.example) ortam şablonu |
| Depo kökü | [`AUTH_SETUP.md`](AUTH_SETUP.md) Supabase Auth ve e-posta kurulumu |
| Depo kökü | [`DEPLOYMENT.md`](DEPLOYMENT.md) dağıtım yöntemleri ve tarihsel yayın notları |
| `docs/` | [`stockbear-kapsam.md`](docs/stockbear-kapsam.md) katalog kaynağı, filtreler ve dosya özeti |
| `docs/development/` | [`PROVIDER_COVERAGE.md`](docs/development/PROVIDER_COVERAGE.md) sağlayıcı ve fiyat kapsamı |
| `docs/development/` | [`TASK_REGISTER.md`](docs/development/TASK_REGISTER.md) açık görevler ve kabul durumları |
| `docs/development/` | [`TEST_EVIDENCE.md`](docs/development/TEST_EVIDENCE.md) tarihli otomatik test sonuçları |
| `docs/development/` | [`BROWSER_VERIFICATION.md`](docs/development/BROWSER_VERIFICATION.md) tarayıcı doğrulaması |

## Yayın ve lisans

Üretim adresi [StockBear](https://stockbear-theta.vercel.app/). Bu README, [PR #3](https://github.com/BaranBaser/stockbear/pull/3) içindeki `codex/multi-asset-catalog` çalışma dalını açıklar. Vercel önizlemeleri oturum gerektirebilir. Uzak commit ve kontroller PR üzerinden takip edilir.

Depo herkese açıktır. Açık kaynak lisansı ilan edilmemiştir. Piyasa verisinin kullanımı ve yeniden dağıtımı sağlayıcının koşullarına tabidir.

## Eksikler ve bilinen hatalar

- **Katalog kapsamı:** BIST’in resmî tam evreni, NYSE ve NYSE American, geniş TEFAS, Eurobond ve kripto kapsamı doğrulanmadı. Katalogdaki tüm araçlar fiyat, alarm, grafik veya AI desteği anlamına gelmiyor.
- **Fiyat ve tarih:** TCD, katalogdaki Eurobond ve ECB döviz çiftleri için bağlı doğrulanmış günlük geçmiş yok. Metal vadeli serisinden gram/TL veya spot fiyat türetilmiyor. Eurobond temiz/kirli fiyatı, YTM, duration ve spread sistemi açık. LuxSE tarihsel dağıtımının lisans şartları var. [LuxSE tarihsel veri](https://www.luxse.com/market-data-services/market-data-products/historical-data)
- **Tam özellik eşitliği:** BIST dışı gelişmiş Analiz ekranı, geniş Screener, fiyat alarmı, portföy muhasebesi, rapor, gerçek alım-satım pratiği, Kronos ve backtest kapsamları tamamlanmadı. V6 katalog fazı (Aralık 2026) kapsamında Teknik Grafik’te ayrı MACD, ATR ve destek/direnç katmanları bulunmuyor.
- **Ölçüm ve performans:** Katalogdaki tüm varlıklarda fiyat sağlanabilirliği ölçülmedi. Tarama sınırları süreç içi. Dağıtık rate limiting, sağlayıcı yedeği, kesin seans kapanış takvimi ve panel kapandıktan sonra tarama devamı açık.
- **Kullanıcı verisi:** Bulut eşitleme, iki gerçek Supabase hesabıyla uçtan uca kabul testi, otomatik yedek geri yükleme ve eşzamanlı sekme yazım garantisi açık. Alarmlar yalnız ilgili sayfa açıkken kontrol edilir.
- **Android, PWA ve çevrimdışı çalışma:** Bu dalda uygulama manifesti, aktif uygulama service worker kaydı veya TWA/Bubblewrap yapılandırması bulunmuyor. `public/sw.js` yalnızca eski worker kaydını kaldırır ve çevrimdışı önbellek sağlamaz. PWA + TWA + Bubblewrap, Android dağıtım hedefidir. Kurulum, çevrimdışı çalışma ve Android paketleme açık iş olarak izlenir.
- **Beta ve yayın:** Çok sayfalı PDF yerleşimi açık. Önceki Netlify Preview derlemeyi tamamladı, dağıtım aşamasında başarısız oldu. Ayrıntılı hata satırı erişilebilir günlükte doğrulanamadı. Vercel Preview ve production ayrı ortamlardır. [Netlify kaydı](https://app.netlify.com/projects/eloquent-pixie-d61eb0/deploys/6b169fe93544c916f1300abe)
- **Kalite takibi:** Kalan görevler ve doğrulama düzeyi `TASK_REGISTER.md` dosyasındadır. Ticari veri dağıtım hakları tüm kaynaklar için teyit edilmedi.
