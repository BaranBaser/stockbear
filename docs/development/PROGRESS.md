# 7 Aralık 2026

## V2 oturumu

- SB-001 `909d122`: tek oturum bağlamı, hesap kapsamına göre dört yerel koleksiyon, kapsamlı sorgu anahtarları, eski kayıtların açık onayla grup bazında kopyalanması. İki gerçek Supabase hesabıyla tarayıcı doğrulaması açık.
- SB-007 `33c415b`: ana sayfa keşfi, Analiz ve Grafik için katalog kimliği, çoklu varlık takibi. BIST dışı AI, Portföy, Alarm, Rapor, Screener ve Karşılaştırma işlevleri açık.
- SB-028 `bde0be7`: analiz seçili sembol, fiyat para birimi ve veri revizyonuna bağlı. İndirme kilidi eşzamanlı çıktıyı önler ve ekran değişirse sonucu iptal eder. Gerçek dosya dışa aktarım yarışı tarayıcıda denenmedi.
- SB-036: Git adresi, çalışma ağacı, örnek ortam, CI ve build çıktıları bilinen anahtar biçimleri için değerleri yazdırmadan incelendi. Eşleşme görülmedi. GitHub token rotasyonu ve CI taraması açık.

- SB-003 `1fcc4ab`: normal durumdaki kayıt ekranları ve Ayarlar tarayıcıda saklama ve cihazlar arası eşitleme sınırını gösteriyor.
- SB-004 `054bb62`: instruments.ts, BIST evrenini catalog.ts üzerinden türetiyor. NETGL normalizasyonu ve ABD sembol ayrımı test edildi.
- SB-008 `f22386a`: Portföy aynı kapanış aralıklarına ait ağırlıklı getirilerle yıllık volatiliteyi hesaplıyor. Yetersiz örneklemde hesap yok.
- SB-009 `0f54402`: ml.engine.ts yatay seride RSI 50 döndürüyor. Tek yönlü seriler 100 ve 0.
- SB-036: uzak adresin temiz olduğu doğrulandı. Yaygın GitHub token biçimleri için sınırlı dosya/geçmiş taraması eşleşme bulmadı. Anahtar iptali ve CI taraması açık.
