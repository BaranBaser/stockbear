# 7 Aralık 2026

- SB-003 `1fcc4ab`: normal durumdaki kayıt ekranları ve Ayarlar tarayıcıda saklama ve cihazlar arası eşitleme sınırını gösteriyor.
- SB-004 `054bb62`: instruments.ts, BIST evrenini catalog.ts üzerinden türetiyor. NETGL normalizasyonu ve ABD sembol ayrımı test edildi.
- SB-008 `f22386a`: Portföy aynı kapanış aralıklarına ait ağırlıklı getirilerle yıllık volatiliteyi hesaplıyor. Yetersiz örneklemde hesap yok.
- SB-009 `0f54402`: ml.engine.ts yatay seride RSI 50 döndürüyor. Tek yönlü seriler 100 ve 0.
- SB-036: uzak adresin temiz olduğu doğrulandı. Yaygın GitHub token biçimleri için sınırlı dosya/geçmiş taraması eşleşme bulmadı. Anahtar iptali ve CI taraması açık.
