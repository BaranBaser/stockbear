# Stockbear çevrimiçi beta dağıtımı

7 Aralık 2026 itibarıyla doğrulanan [production adresi](https://stockbear-theta.vercel.app/) Vercel'deki `baranbasers-projects/stockbear` projesine ve `58b2c07` commit'ine bağlıdır. `stockbear-bay.vercel.app` aşağıdaki tarihsel dağıtımın adresidir. Preview için çalışma dalının [PR kaydını](https://github.com/BaranBaser/stockbear/pull/3) kullanın.
Node.js 24 kullanılır. `VERCEL=1` olduğunda build Vercel presetini; yerel ve
Docker derlemelerinde node-server presetini seçer. `NITRO_PRESET` önceliklidir.
Sunucu fonksiyonları gereklidir; `.output/public` tek başına yayımlanmamalıdır.

13 Kasım 2026 son yayın: `dpl_3HsyArSXArqcY9NRWWS9T4HorcEW` (READY),
https://stockbear-mpn8cs7zp-bear-72e6.vercel.app. Bilinen yayın adresine promote
edildi. Canlı smoke: sağlık metotları, 15 sayfa, 40 varlık, 404 ve emekli worker
geçti. Tarayıcıda signup/signin bağlantıları doğru formu açtı; konsol hata
kaydı boştu. Giriş yapılmış hesap ve canlı parola sıfırlama bu son yayında
yeniden denenmedi. Yeni Supabase bağlantısı ve mail kapısı true ile derlendi.

## Kontroller

```sh
npm ci
npx tsc --noEmit
npm test
npm audit --audit-level=moderate
npm run build
npm run smoke
```

Smoke geçici üretim sunucusunu başlatıp durdurur; 15 sayfa, derlenmiş varlıklar,
404, GET/HEAD/POST sağlık yanıtları ve eski service worker kaldırma betiğini
denetler. Canlı piyasa verisi, etkileşim veya mail teslimatını doğrulamaz.
`npm run lint` tüm depoda anlamsal ESLint kurallarını çalıştırır.
`npm run lint:format` biçimlendirme kurallarını da denetler. Mevcut
biçimlendirme borcu ayrı izlenir. Hesaplar Supabase kullanır.

## Hesap yapılandırması

- `VITE_SUPABASE_URL`: yeni Stockbear projesinin adresi.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: yalnızca yayınlanabilir istemci anahtarı.
- `VITE_AUTH_EMAIL_READY=false`: SMTP, gerçek teslimat ve dönüşler doğrulanana kadar.

`VITE_` değerleri istemciye girer; SMTP parolası, secret/service_role anahtarı
ve sunucu sırları bunlara konmaz. Mail ayarları Supabase panelinde tutulur.
[Hesap kurulum durumu](AUTH_SETUP.md) yeni proje, dönüş adresleri ve henüz
kanıtlanmayan akışları belirtir. Ortam değişkeni güncellemek mevcut dağıtımı
değiştirmez; yeniden derleme gerekir.

## Vercel yayın yolu

Çalışma dalına fast-forward push sonrası GitHub Actions ve Vercel Preview
sonucunu doğrulayın. Production dağıtımı ve ana dal işlemleri için açık onay
alın. `.vercel/project.json` yerel bağlantıdır; Git'e eklenmez.

Hazır dağıtımda kontroller geçince `promote` ile bilinen yayın adresine geçilir.
Korumalı önizlemeler için mevcut oturumla erişin; korumayı devre dışı bırakmayın.
Önceki başarılı dağıtım kimliğini kaydedin; sorun olursa önceki dağıtımı
etkinleştirin. Kullanıcı kayıtlarını silmeyin.

13 Kasım'daki önceki yayın `dpl_DhDNLtnxTVmkEpn6n1YQTLk5giae` üzerinde About
kaldırıldı. Yayın adresinde 15 sayfa/53 varlık smoke ve tarayıcıda gerçek
THYAO/GARAN fiyat-geçmiş akışı geçti. Sonraki gelişmiş Ayarlar ve yeni Supabase
bağlantısı için eski kanıtı kullanmayın; yeni dağıtımı ayrıca doğrulayın.

## Docker / alternatif Render

```sh
docker build -t stockbear:beta .
docker run --rm -p 127.0.0.1:4322:10000 stockbear:beta
npm run smoke -- http://127.0.0.1:4322
```

Hesap değişkenleri Docker derlemesine build arg olarak verilmelidir. Runtime
yalnızca `.output` içerir ve `node` kullanıcısıyla çalışır. `HOST=0.0.0.0`,
varsayılan `PORT=10000`; Render kendi portunu verebilir. `render.yaml` alternatif
yapılandırmadır; doğrulanmış aktif yayın Vercel'dedir.

Bu beta çevrimiçidir. PWA ve arka plan push bildirimi sunulmaz; alarmlar alarm
sayfası açıkken kontrol edilir. Kişisel kayıtlar tarayıcıda kalır; hesap girişi
bu kayıtları buluta taşımaz. Alan adı/cihaz değişiminde yedek gerekir.
