# stockbear

Yapay zeka destekli BIST hisse analiz platformu. Zaman damgalı Yahoo Finance verileri (gecikmeli olabilir), makine öğrenmesi tabanlı teknik analiz ve profesyonel raporlama.

## Tech Stack

- **Frontend**: TanStack Start (React 19 + Vite + Nitro)
- **Analiz**: TypeScript teknik analiz motoru ve harici Kronos servisi
- **Styling**: Tailwind CSS v4
- **Charts**: Recharts, lightweight-charts
- **Auth**: Supabase Auth (e-posta/şifre, PKCE)
- **Deploy**: Vercel; ayrıca Docker/Render paketi

## Kurulum

```bash
npm install
```

## Geliştirme

```bash
npm run dev          # Varsayılan: http://localhost:3000
```

## Build

```bash
npm run build
npm run preview
```

## Test

```bash
npx vitest run
```

## Tip Kontrolü

```bash
node_modules/.bin/tsc --noEmit
```

## Ortam Değişkenleri

`.env` dosyası oluşturun (`.env.example` şablon olarak kullanılabilir):

| Değişken | Açıklama | Zorunlu |
|----------|----------|---------|
| `VITE_SUPABASE_URL` | Supabase proje URL'si | Hesap işlemleri için |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yalnızca yayınlanabilir istemci anahtarı | Hesap işlemleri için |
| `VITE_AUTH_EMAIL_READY` | Mail gönderimi ve dönüşler doğrulandıktan sonra `true` | Varsayılan `false` |

`service_role`, Supabase secret key veya SMTP şifresini `VITE_` değişkenlerine
koymayın. SMTP bilgileri yalnızca Supabase yönetim panelinde tutulur. E-posta
gönderimi doğrulanana kadar kayıt ve şifre sıfırlama butonları kapalıdır;
giriş ve mevcut oturum işlemleri ayrı çalışır. Kurulum: [AUTH_SETUP.md](AUTH_SETUP.md).

Ayarlar; Hesap, Güvenlik, Görünüm, Bildirimler, Veri ve yedekler, Gelişmiş
bölümlerine ayrılmıştır. Açık/koyu/sistem teması, yazı boyutu, kompakt görünüm ve
hareket azaltma anında uygulanır. Yedekler oturum anahtarı içermez. “Hakkında”
bölümü kullanıcı isteğiyle kaldırılmıştır.

## Mimari

```
stockbear/
├── src/
│   ├── routes/          # Sayfa bileşenleri (TanStack Router)
│   ├── components/      # Yeniden kullanılabilir bileşenler
│   ├── lib/             # Yardımcı fonksiyonlar, API çağrıları, ML motoru
│   └── assets/          # Görseller
├── Dockerfile           # Production build
└── render.yaml          # Render deploy config
```

## Özellikler

- **Fiyat Verisi**: Yahoo Finance fiyatları, sağlayıcı zamanı, kısmi sonuç ve yenileme hatası gösterimi
- **Teknik Analiz**: RSI, MACD, Bollinger Bantları, Stokastik, ADX, CCI, ATR, OBV, VWAP
- **AI Sinyalleri**: Ridge Regression, Momentum, Mean Reversion, EMA modelleri ile AL/SAT/BEKLE sinyalleri
- **Portföy Takibi**: Pozisyon ekleme, kâr/zarar hesaplama, sektör dağılımı
- **Hisse Karşılaştırma**: 2-4 hisse arasında karşılaştırmalı analiz
- **Haberler**: Yahoo Finance haberleri, duygu analizi ile
- **Alarm Sistemi**: Fiyat alarmı, tarayıcı bildirimleri
- **Grafik**: TradingView tarzı candlestick grafik
- **Screener**: Filtreleme ile hisse tarama
- **Rapor**: PNG/PDF olarak profesyonel analiz raporu
- **Çevrimiçi beta**: İnternet bağlantısı gerekir. Doğrulanmamış PWA/çevrimdışı destek bu sürümde kapalıdır.

## Lisans

Bu özel depoda henüz bir LICENSE dosyası bulunmuyor. Açık kaynak lisansı ilan edilmemiştir.

## Beta geliştirme durumu

`npm run build` Windows ve Linux üzerinde Node tabanlı build komutunu kullanır.
Yerel üretim sürümünü başlatmak için önce build alın, sonra `npm start` çalıştırın.
PowerShell üzerinde özel port için `$env:PORT='4321'; $env:HOST='127.0.0.1'; npm start` kullanılabilir.

Fiyatlar ve grafikler servis hatasında örnek veriye dönmez. Son başarılı fiyatlar
sayfa açıkken sorgu önbelleğinde tutulur ve kendi sağlayıcı zamanlarıyla gösterilir;
tarayıcı kapalıyken fiyat takibi yapılmaz. Hacim lot/adet cinsindedir.
F/K ve piyasa değeri bu fiyat servisinden sağlanmadığı için örnek sayılar kullanılmaz.

`npm test` birim ve sunucu handler testlerini HTTP taşımasından ayrı çalıştırır.
Fixture testleri canlı sağlayıcı kontrolünün yerini tutmaz.

Yayın kapsamı ve kalan kontroller için [RELEASE_PLAN.md](RELEASE_PLAN.md).
Analiz hesaplarının birim testleri geçmektedir; modelin gelecekteki başarısı için kalibrasyon yapılmamıştır. PWA beta kapsamından çıkarılmıştır.

Node.js 24 kullanın. Kilit dosyasındaki sürümlerle kurulum için `npm ci`, derlemeden
sonra üretim sunucusunun temel HTTP kontrolleri için `npm run smoke` çalıştırın.
GitHub Actions aynı kurulum, tip kontrolü, test, bağımlılık taraması, derleme ve
HTTP kontrollerini çalıştıracak şekilde ayarlanmıştır; uzak çalışması henüz yapılmadı.
Dağıtım ve geri dönüş adımları: [DEPLOYMENT.md](DEPLOYMENT.md).

## Cihazdaki kayıtlar ve yedekleme

Portföy, takip listesi, alarmlar ve alarm geçmişi bu tarayıcıda saklanır;
hesaplar veya cihazlar arasında senkronize edilmez. Aynı sayfadaki bileşenler
ortak kayıtları kullanır; diğer sekmelerdeki değişiklikler depolama olaylarıyla
yenilenir. Aynı anda farklı sekmelerden yazmak işlem garantisi sağlamaz.

Bozuk kayıtlar otomatik silinmez veya üzerlerine yazılmaz. Ekrandaki uyarıdan
mevcut ham kaydı yedekleyebilir ve yeniden okumayı deneyebilirsiniz. Depolama
dolu veya kapalıysa başarısız değişiklik kaydedilmiş gibi gösterilmez.
Mevcut dizi biçimindeki kayıtlar desteklenmeye devam eder.

Ayarlar → Veri & Önbellek bölümündeki **Önbelleği Temizle** kişisel kayıtları
korur. **Kayıtları Sıfırla** onaydan sonra dört kayıt grubunu ve yerel önbelleği
siler; takip listesi varsayılan üç hisseye döner. Tercihler ve başka uygulamaların
verileri korunur. Önce **Dışa Aktar** ile yedek alın. Otomatik yedekten geri
yükleme henüz yoktur. Alarmlar yalnızca alarm sayfası açıkken kontrol edilir.

## Analiz ve geçmiş test metodolojisi

- Ana analiz ve teknik tarama en az 50 geçerli günlük OHLCV mumu kullanır. Gün içi yüksek/düşük fiyatlar kapanıştan türetilmez.
- Yıllık volatilite, son en fazla 60 günlük logaritmik getirinin örnek standart sapmasının `sqrt(252)` ile çarpılmasıdır. 252 işlem günü varsayılır.
- Teknik puan 0–100 arası yön puanıdır; başarı olasılığı değildir. Gelecek fiyat bantları sezgisel aralıklardır, kalibre edilmiş güven aralıkları değildir.
- MAPE, geçmiş tahminlerin ortalama mutlak yüzde hatasıdır. Yeterli geçmiş değerlendirme noktası olmayan ufuklarda hata puanı yerine eksik test bilgisi gösterilir.
- Backtest her tahmin için yalnızca o tarihe kadar bilinen mumları kullanır. Beş işlem günlük çakışmayan dönemlerde yükseliş tahmininde sonraki seansın açılışında alım, hedef günün kapanışında çıkış varsayılır; aksi halde nakitte beklenir. Al-tut getirisi aynı başlangıç/bitiş aralığıyla karşılaştırılır. Komisyon, kayma, vergi ve temettü dahil değildir.
- Doğrulanmış başarı oranı olmadan Kelly pozisyon yüzdesi veya dönemleri uyuşmayan verilerden Sharpe oranı üretilmez.
- AI tablosu ve analiz kartları fiyatın sağlayıcı para birimini taşır.

PWA kaydı ve manifest bağlantısı kaldırılmıştır. `/sw.js`, eski kayıtların
güncelleme kontrolünde kendilerini kaldırmaları için yalnızca bir emeklilik worker'ı
sunar; istekleri yakalamaz ve kullanıcı kayıtlarını silmez. Eski worker ile açık
kalmış sekmelerin yeniden yüklenmesi gerekebilir. PWA daha sonra gerçek Chrome/Edge
kurulum ve çevrimdışı testleri tamamlanarak ayrı bir sürümde açılabilir.
