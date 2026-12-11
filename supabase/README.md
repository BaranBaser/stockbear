# Yerel veritabanı doğrulaması

`bash scripts/test-rls.sh` ağsız, dışarıya port açmayan geçici bir PostgreSQL
konteynerinde migration'ı iki defa çalıştırır. PostgreSQL'deki RLS ve kısıtlar
gerçektir. Supabase Auth rolleri ve JWT `sub` değeri yerel fixture'dır.
Bu test Supabase oturumu, uzak veritabanı veya istemci eşitlemesi kullanmaz.

Migration, sahipli satırlarda RLS'yi, bileşik yabancı anahtarları, sunucu
revizyonunu ve alarm tekrar anahtarını kurar. Alarm geçmişine istemci tarafı
yalnız kendi kayıtlarını okuyabilir. Zamanlayıcı rolü yazar. Push aboneliği
verisi tarayıcı dışına gönderilmeden önce doğrulanmış teslimat sağlayıcısı
ve adres doğrulama politikası gerekir.

İstemci henüz bu tablolara yazmaz. Misafir ve eski kayıtların aktarımı, offline
kuyruğu, çakışma önizlemesi, teslimat ve gerçek iki Supabase hesabıyla test
açıktır. Uzak migration ayrı onay gerektirir. Migration sırasında SQL hatasında
transaction geri alınır. Kullanım başladıktan sonra geri dönüşte tablolar
silinmez: önce yazıcılar durdurulur, yedek alınır ve ileri migration hazırlanır.
