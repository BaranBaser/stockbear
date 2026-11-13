# Stockbear hesap ve mail kurulumu

Yeni uygulama bağlantısı: Supabase **stockbear**, BearWork, Seoul.
Proje referansı: `pggfrnmwfdelfhakkzhf`, organizasyon:
`dqpfxijaxnsgxzaaazhs`. Eski pasif Supabase projesi değiştirilmedi.
Uygulama: `https://stockbear-bay.vercel.app`.

## Hesap değişikliği — 13 Kasım 2026

Kullanıcı tarayıcıda açık hesabı kullanmayı seçti. Bu hesaptaki BearWork ayrı ve
ücretsiz bir organizasyondur. Bağlı Supabase aracının bu organizasyona erişimi
yok; ayarlar kullanıcının açık paneli üzerinden yönetildi.

Kullanıcı yeni `stockbear` projesini oluşturdu. Panelde Healthy, Nano, Seoul
(`ap-northeast-2`) görüldü. Yerel `.env.local` ve Vercel Production URL ile
yayınlanabilir anahtar yeni projeye güncellendi. Bu değişiklik mevcut dağıtımı
değiştirmez; yeniden derleme gerekir. Kullanıcı SMTP anahtarını panelde girip
kaydetti; gönderici Stockbear, sunucu Brevo, port 587. Kullanıcı kendi Gmail
adresini gönderici ve test alıcısı olarak onayladı. Yerel test derlemesinde
mail işlemleri açıldı. Yeni bağlantıyla build ve smoke geçti.
Eski `rvjdrxohsqjfaqgqelfs` projesi silinmedi; kullanıcı verisi taşındığı iddia
edilmez. Portföy ve diğer uygulama kayıtları hâlâ tarayıcıda tutulur.

Site URL `https://stockbear-bay.vercel.app` olarak kaydedildi. Dört tam dönüş
adresi panelde kaydedildi ve yeniden okundu: yayın ve `127.0.0.1:4321` için
`/ayarlar?section=account` ve `/ayarlar?section=security&flow=recovery`.
Yeni projenin public Auth settings yanıtında email açık, signup açık ve
autoconfirm kapalı olduğu doğrulandı.

İlk gerçek kayıt denemesi başarısız: Supabase Auth logs, `/signup` için HTTP 500
ve Brevo'dan `535 5.7.8 Authentication failed` gösterdi. Ağ/CORS kesintisi değil;
SMTP kimlik doğrulaması reddediliyor. Brevo panelinde sunucu/login eşleşti,
StockBear.app SMTP anahtarı Active ancak Last used boş. Kullanıcıdan yeni SMTP
anahtarının tam değerini doğrudan Supabase'e kaydetmesi istendi. Bu hata
sonrasında kullanıcı yeniden kayıt/doğrulama denemesinin çalıştığını ve
hesabına giriş yaptığını bildirdi. Bu son başarı kullanıcı tarafından
doğrulandı; tarayıcı kontrolü Esc ile durduğu için sunucu logu ve doğrulanmış
hesap ekranı yeniden okunamadı. Canlı şifre sıfırlama henüz denenmedi.

## Uygulanan akışlar

- E-posta/şifreyle kayıt, giriş ve doğrulama e-postasını yeniden isteme.
- PKCE dönüşü ve PASSWORD_RECOVERY oturumuyla yeni şifre belirleme.
- Normal şifre değişiminden önce mevcut şifreyle yeniden doğrulama.
- Profil görünen adı, bu cihazdan çıkış ve diğer oturumların yenilenmesini durdurma.
- Oturumlar tarayıcıda yönetilir; server-side yetki gerektiren özel veri endpoint'i
  veya portföy bulut senkronizasyonu bu değişiklikte eklenmedi. User metadata
  yalnızca görünen ad için kullanılır, yetki kararı için kullanılmaz.
- Yedek dışa aktarımı yalnızca dört kayıt grubu ve görünüm tercihlerini içerir;
  `stockbear.auth` ve kurtarma bayrağı dışarı aktarılmaz.

## Yayın kapısı: mail gönderimi

`VITE_SUPABASE_URL` ve yayınlanabilir anahtar Vercel Production ortamına eklendi.
Kullanıcının başarılı mail/kayıt doğrulamasından sonra yayın için
`VITE_AUTH_EMAIL_READY=true` kullanılır. Yeni kurulumlarda varsayılan false
kalmalıdır. Başarılı birim testleri canlı mail teslimatını kanıtlamaz.
Varsayılan Supabase SMTP'si genel alıcılara açık değildir.

[Supabase SMTP belgesi](https://supabase.com/docs/guides/auth/auth-smtp),
[Brevo ücretsiz planı](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans).
Kullanıcı alan adı satın alımını reddetti. `stockbear.app` satın alınmadı; ödeme veya
ücretli plan başlatılmadı. Brevo ücretsiz hesap açıldı ve telefon doğrulaması kullanıcı
tarafından tamamlandı. Kullanıcı SMTP anahtarı oluşturduğunu bildirdi; gizli değer
sohbete istenmedi ve kaynak koduna eklenmedi.

## Supabase panelinde tamamlanacak ayarlar

1. Authentication → URL Configuration: Site URL
   `https://stockbear-bay.vercel.app`; izin verilen dönüşler:
   `https://stockbear-bay.vercel.app/ayarlar` ve yerel test için
   `http://127.0.0.1:4321/ayarlar`. Tam eşleşme kuralına göre query string içeren
   hesap/güvenlik dönüşlerini de test edin. Geniş `**` alan adı kalıbı kullanmayın.
2. Authentication → Email → SMTP: `smtp-relay.brevo.com`, port `587`,
   Brevo panelindeki SMTP login ve gizli SMTP anahtarı. Şifreyi doğrudan
   Supabase paneline girin; uygulama değişkenlerine veya Git'e koymayın.
3. Gönderici adresi Brevo'da doğrulanmış olmalı; gönderici adı `Stockbear`.
   Ücretsiz e-posta adreslerinde Brevo'nun gönderici alan adı değişimi ve
   teslimat sınırlamaları geçerlidir. Gönderici panelindeki uyarıları doğrulayın.
4. Email provider açık, e-posta doğrulama açık (`mailer_autoconfirm=false`),
   minimum parola uzunluğu 10; servis hız sınırları korunmalı.
5. Onaylanmış test alıcısıyla kayıt → doğrulama → giriş → profil güncelleme →
   çıkış/yeniden giriş → şifre sıfırlama → yeni şifreyle giriş akışını deneyin.
   Geçersiz veya süresi geçmiş bağlantıların açık hata vermesini kontrol edin.
6. Teslimat ve dönüşler geçince `VITE_AUTH_EMAIL_READY=true` yapıp yeniden
   derleyin. Önce staged dağıtımda, sonra gerçek alan adında doğrulayın.

## Kanıt

106 test; hesap menüsünde çıkış ve başarısız çıkışta tekrar deneme, doğrudan signup formu, kayıt hatasında başarı mesajı üretilmemesi, yanlış mevcut şifreyle
parola güncellenememesi, recovery şifre akışı, geç gelen ilk oturumun yeni oturumu
ezmemesi, unmount temizliği, kapalı depolama, eski tema geçişi ve yedekten oturum
verilerinin dışlanmasını kapsar. Supabase public Auth settings yanıtında email
aktif ve autoconfirm kapalı olduğu doğrulandı. Eski projenin security advisors
sonucu yeni projenin güvenlik kanıtı değildir. Tarayıcıda gerçek Supabase'e
hatalı giriş doğru hata verdi. Pozitif kayıt/mail sonucu kullanıcı tarafından
bildirildi; canlı şifre sıfırlama ve yeni şifreyle giriş açık kontroldür.
