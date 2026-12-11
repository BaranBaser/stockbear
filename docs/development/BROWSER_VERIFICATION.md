# Yerel tarayıcı kanıtı · 7 Aralık 2026

V7.1.11 · Yerel production build üzerinde THYAO ve QQQ eski sembol URL’sinden açıldı. Analiz → Grafik bağlantısı her ikisinde de katalog kimliğine gitti. THYAO için TRY ve QQQ için USD cinsinden gerçek Yahoo Finance kapanışı ve günlük grafik görüldü.

V7.1.10 · Yerel production build tarayıcıda açılıp manifest bağlantısı gözlendi. Sunucu durdurulunca doğrudan Portföy adresinde “Bağlantı kurulamadı” ekranı geldi. Cihaz kurulumu ve iki sürüm arası güncelleme bildirimi bu oturumda doğrulanmadı.

V7.1.9 · Yerel production build üzerinde Piyasa filtrelerinden Düşen ve En Yüksek Hacim açıldı. 7 Aralık İstanbul zaman damgalı gerçek sağlayıcı satırları doğru yönde sıralandı. Ana sayfadaki dört sıralama bölümü açıldı. Karışık gün denetimi regresyon testindedir.

V7.1.8 · Yerel production build tarayıcıda açıldı. THYAO günlük mum grafiği ve son tamamlanmış mum başlangıcı etiketi göründü. Menüden Hisse Analiz sayfasına geçişte konsol hatası gözlenmedi. Bu kontrol canlı Vercel yapılandırmasını veya canlı alarm teslimatını kapsamaz.

V6 `2092a09`: AI → Sinyal Analizi → Nasdaq/NVDA seçimiyle gerçek sonuç; metal evreninde GC, PA, PL ve SI sonuçları USD/troy ons; SI bağlantısında 252 mumla AI. BTC bağlantısında 365 yıllık gözlem yaklaşımı doğrulandı. Eurobond kaydı veri eşlemesi olmadığı için sinyal üretmedi. 390 px'de AAPL ve GC mum grafiği açıldı, GC hacim katmanı 126/126 gözlem gösterdi. Varsayılan THYAO mum grafiği açıldı.

V3 `ce59219`. AI aracının kendi seçicisiyle AAPL açıldı. Yenilemeden sonra kimlik korundu ve Analizi başlat ile Yahoo Finance üzerinden 4 Aralık 2026 tarihli son kapanışı içeren 252 mumla ensemble sonucu üretildi. Çoklu karşılaştırma AAPL, NVDA, THYAO ve QQQ için yenilemeden sonra 62 ortak işlem günü gösterdi. QQQ kaldırılarak BTC seçildi ve gerçek kapanışla ortak dönem performansı oluştu. Ana sayfa → AAPL → Analiz → Grafik → Takip, yenilemeyle yeniden geçti.

SB-028, `fe45d0b`. THYAO PNG oluşturma başlatılıp ASELS seçildi; 6,5 saniyelik gözlemde eski indirme olmadı ve ASELS raporu açıldı. Ayrı başarılı ASELS PNG indirmesi 1090 × 2620 piksel. OCR, dosyanın içindeki başlığı “Aselsan (ASELS)” olarak okudu. PDF sayfalama bu kanıtın kapsamına girmez.

`33c415b` uygulama ağacıyla ana sayfa → AAPL → Analiz → Grafik akışı 1280 px ve 390 px genişlikte doğrulandı. Nasdaq kimliği `equity:XNAS:AAPL`, para birimi USD, seri Yahoo Finance günlük kapanışlarından geldi. Masaüstünde takibe eklendi. Grafik yenilemesi ve mobil Takip Listesi yenilemesi aynı kaydı gösterdi. Analiz ve Teknik Grafik'e doğrudan girilip her aracın kendi seçicisinde AAPL denendi.

Teknik Grafik seçicisinden NVDA, QQQ, Bitcoin ve altın için gerçek kapanışlar gözlendi. USD/TRY ve TCD tanımlandı, bağlı doğrulanmış geçmiş kaynağı bulunmadığı gösterildi. Bu oturumda bütün varlıklar, bütün ekranlar ve iki canlı Supabase hesabı tarayıcıda denenmedi.

`bde0be7` ile Rapor sayfasında THYAO hazırken ASELS seçildi. Sonuçta THYAO içeriğinin kaldırıldığı, ASELS raporunun geldiği ve indirme düğmesinin hazır duruma döndüğü görüldü. Bekleyen dışa aktarma yarışı için kanıt otomatik testtir.

| Ortam | İzlenen sürüm | Durum |
| --- | --- | --- |
| Başlangıç yerel HEAD ve dal | 736355e | Katalog ve önceki dört düzeltme mevcut |
| origin/main | 58b2c07 | `b15bb94` ve önceki dört yerel düzeltme bu dalda yok |
| Origin çalışma dalı ve PR #3 | b15bb94 | Katalog, önceki dört yerel düzeltmeden önceki sürüm |
| Vercel Preview | Commit GitHub kontrolünde b15bb94 ile ilişkili | Ready, giriş yönlendirmesi |
| Vercel production | stockbear-kbxr6go58-baranbasers-projects.vercel.app | Ready, dağıtım kaydı Git SHA sunmadı |
