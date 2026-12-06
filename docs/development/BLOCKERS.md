# Açık bağımlılıklar

- SB-006: Kullanımı doğrulanmış resmî BIST dökümü ve ayrı referans dosyası.
- SB-002/034: İzole Supabase test ortamında iki hesap ve oturum testleri gerekiyor. Üretim değişikliği ayrı onaya bağlı.
- SB-036: Sohbette paylaşılan kimlik bilgilerinin geçerliliği test edilmedi. İptal durumu ve otomatik geçmiş taraması doğrulanmadı.
- SB-046: Yeniden dağıtım, kalıcı saklama ve ticari kullanım hakları sağlayıcı bazında doğrulanmalı.
- V3 fast-forward push: Uzak çalışma dalı yerel geçmişin atası ve Vercel production dalı main. HTTPS Git kuru çalıştırması terminalde yetkili oturum bulamadı. GitHub'a mevcut commit'leri koruyan yazma oturumu gerekli.
