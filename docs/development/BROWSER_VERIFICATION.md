# Yerel tarayıcı kanıtı · 7 Aralık 2026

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
