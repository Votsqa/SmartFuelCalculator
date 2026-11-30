t# Günlük Rapor & Handover — SmartFuel Maps (2026-11-16)

## 1. Çalışan Ortam
- **Yerel Sunucu:** `dotnet run` arka planda aktif (`http://localhost:5000`).
- **Google Maps API:** `wwwroot/index.html` içine API anahtarı (`libraries=places,geometry`) tanımlandı; `async defer` kaldırılarak yükleme sırası düzeltildi.

## 2. Arayüz & Tasarım Değişiklikleri
- **Tam Ekran Harita & İnce Navbar:** `wwwroot/index.html` ve `wwwroot/css/style.css` güncellendi. Üstte `48px` ince siyah-beyaz navbar (**SmartFuel Maps**, **Araçlar**, **Geçmiş & Özet**), altında tam ekran harita yer alıyor.
- **İlk Giriş Karşılama Ekranı:** Siyah-beyaz, arkada haritayı hafif transparan gösteren `#landingOverlay` eklendi. `localStorage` (`smartfuel_seen_intro`) + `<head>` içindeki anlık sınıf kontrolüyle yalnızca ilk girişte görünüyor; F5 / Ctrl+F5'te tekrar açılmıyor.
- **Sol Yüzen Adım Adım (3-Step) Panel:**
  - **Adım 1:** Araç seçimi yerine tıklanabilir **Motor Hacmi** (`1.0 L` – `2.0 L+`) ve **Yakıt Tipi** (`Benzin`, `Dizel`, `LPG`, `Hibrit`) hapları + otomatik hesaplanan `L/100km` tüketim alanı.
  - **Adım 2:** Navigasyon tarzı bağlantılı Başlangıç / Varış kutuları ve haritadan tıklayarak nokta seçme.
  - **Adım 3:** Yakıt fiyatı, ek gider, kişi sayısı, gidiş-dönüş ve hesaplama.
- **Bağımsız Alt Orta Eğim & Maliyet Barı:** `#bottomChartDock` ekranın alt ortasında bağımsız yatay bar olarak eklendi; `wwwroot/js/app.js` üzerinden rota boyunca **Rakım (m)** ve **Biriken Maliyet (₺)** eğrisini çiziyor.

## 3. Harita, Rota & Hesaplama Motoru (`wwwroot/js/map.js`)
- **Rota Çizimi:** Google `DirectionsService` → `Routes API v2` → **OSRM** (`continue_straight=false` ve çift yönlü en kısa yol kontrolü) yedek zinciriyle çalışıyor.
- **Görsel & Animasyon:** Google Maps tarzı dolgun mavi-indigo (`#3B5BDB` / `#1E3A8A`) rota çizgisi, beyaz yön okları (`FORWARD_CLOSED_ARROW`), `650 ms` animasyonlu uzama, sol paneli hesaba katan `fitBounds` ortalama ve rota ortasında `⏱ X dk • Y km` bilgi baloncuğu.
- **Trafik & Rakım:** Saat dilimi + ortalama hıza göre trafik çarpanı/rengi; Google Elevation API + ücretsiz **Open-Meteo Elevation API** yedeği.
- **İptal:** Analiz kartındaki **✕ (`#btnClearRoute`)** butonu pinleri, rotayı, analiz kartını ve alt grafiği temizliyor.

## 4. Sonraki Adım / Not
- Doğrudan Google'ın canlı trafik verisini kullanmak isterseniz Google Cloud Console → **Credentials → API key → API restrictions** altından **Routes API** ve **Elevation API** izinlerini açmanız yeterlidir; şu anki yedek servislerle tüm özellikler kesintisiz çalışmaktadır.
- **Domaine Geçiş Notu (Kullanıcı Ayrımı):** Site canlı domaine taşındığında her tarayıcıya özel rastgele bir `clientId` (`localStorage`) üretilip API isteklerine eklenecek; böylece her ziyaretçi yalnızca kendi araçlarını ve kendi yolculuk geçmişini görecek.
