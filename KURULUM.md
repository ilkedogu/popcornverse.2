# 🍿 PopcornVerse — Online 3B Sinema

Arkadaşlarınla aynı salonda, aynı anda film izlediğin; kendi sinemanı kurup büyüttüğün online bir 3B sinema simülasyonu.

## Dosya yapısı

```
popcornverse/
├── index.html        → tüm ekranlar (giriş, kayıt, odalar, oyun, kontrol konsolu)
├── style.css         → neon yeşil + koyu tasarım sistemi
└── js/
    ├── core.js       → yardımcılar, kayıt (localStorage), ses efektleri, ürün/market/seviye tabloları
    ├── transition.js → patlamış mısır geçiş ekranı (her geçişte)
    ├── avatar.js     → kadın/erkek karakterler, personel üniforması, yüz ifadeleri, eldeki eşyalar
    ├── world.js      → lobi, gişe, büfe, otomatlar, bekleme koridoru, 6 salon, kontrol odası
    ├── game.js       → hareket, kamera, NPC müşteriler, satış, seviye, market, film oynatma
    ├── net.js        → online odalar (PeerJS / WebRTC), mp4'ü misafirlere canlı aktarma
    └── ui.js         → ekran akışı, HUD, sohbet, modallar, konsol
```

Hiç resim/logo dosyası yok: afişler, menüler, tabelalar, logo ve tüm dokular kodla çiziliyor.

## Bilgisayarında çalıştırma

En kolayı: VS Code'da **Live Server** eklentisiyle `index.html`'i aç.
`index.html`'e çift tıklayarak da açılır ama davet linki sadece site internetteyken arkadaşlarında çalışır.

> İnternet bağlantısı gerekli: Three.js, PeerJS ve fontlar CDN'den yükleniyor.

## İnternete yükleme (ücretsiz)

**Netlify Drop (en hızlısı):** https://app.netlify.com/drop adresine `popcornverse` klasörünü sürükle-bırak. Sana bir link verir.

**GitHub Pages:** Dosyaları bir repoya yükle → Settings → Pages → Branch: `main` / root → Kaydet.

Site yayına girince odayı kur, sağ üstteki 🔗 ile davet linkini kopyala, arkadaşlarına gönder.
Link `...?oda=ABC123` şeklinde olur; açan kişinin oda kodu otomatik dolar.

## Nasıl oynanır

| Tuş | İşlev |
|---|---|
| W A S D / ok tuşları | yürü (Shift: koş) |
| Fareyle sürükle | kamerayı çevir · tekerlek: yakınlaş/uzaklaş |
| E | etkileşim: otur, bilet al, büfe, kapı, konsol… |
| T | büyük ekran (sinema modu) |
| Enter | sohbet |
| Z X C V | selam · alkış · dans · yaşasın |
| Q / G | elindekini ye-iç / bırak |
| 1 2 3 + F | (moderatör) el · bilet zımbası · el feneri, F ile kullan |

Telefonda sanal joystick ve **E** butonu çıkar.

### Moderatör (odayı açan kişi)
- Personel üniformasıyla girer, bilet zımbası ve el feneri ondadır.
- **Kontrol odası** koridorun sonundadır: film yükleme (mp4 / link / YouTube), salon seçimi, ışıklar (açık/loş/kapalı), kapılar, perde, lazer şov, ara, anons, seviye.
- **Otomatik sinema modu** açıkken film başlayınca kapılar kapanır, ışıklar söner, perde açılır, projektör yanar. Film bitince her şey geri açılır.
- Müşteriler (NPC'ler) gişeden ya da otomattan bilet alır, büfeye uğrar, bilet kontrolde bekler. Onları zımbayla keserek bahşiş alırsın.
- Satışlarla seviye atlarsın: **Seviye 2 = 5 bilet + 5 mısır + 5 içecek**. Her seviyede Salon 1'e +5 koltuk, yeni salonlar ve dekorlar açılır.
- **Market**: +5 koltuk, VIP yatar koltuklar, VIP Salon 6, çift kişilik koltuklar, yıldızlı tavan, neon halı, turbo mısır makinesi, lazer şov, neon renk paketi.
- Sinema kaydın (seviye, kasa, alınanlar) bu tarayıcıda saklanır; aynı profille her açışında devam eder.

### Misafirler
- Kendi karakterini tasarlar, oda koduyla gelir.
- Gişe veya bilet otomatından bilet alır, büfeden ve otomatlardan atıştırmalık alır. Her alışveriş moderatörün sinemasının seviyesine sayılır.
- Salonda koltuğa oturunca kamera koltuk görüşüne geçer. Film izlerken dakikada +5 💰 kazanılır.

## Bilmen gerekenler

- **Kayıt**: Profil (isim, karakter, cüzdan) tarayıcının kendi hafızasında (localStorage) tutulur, sunucu yok. Gerçek hesap ve şifre sistemi için Firebase gibi bir arka uç eklenmesi gerekir.
- **Online bağlantı**: Ücretsiz PeerJS bulut sunucusu kullanılır. Çok nadiren meşgul olursa oda "çevrimdışı" açılır; birkaç saniye sonra tekrar dene. Bazı okul/iş ağları (sıkı güvenlik duvarı) WebRTC'yi engelleyebilir; mobil veriyle denemek genelde çözer.
- **Kendi PeerJS sunucun** varsa adrese `?peer=sunucu.com:443` ekleyerek kullanabilirsin (yol: `/pv`).
- **mp4 yükleme**: Bilgisayarından seçtiğin dosya misafirlere canlı video akışı olarak gider (Chrome / Edge önerilir). Yayının kalitesi moderatörün internet hızına bağlıdır.
- **mp4 linki**: Linkin doğrudan video dosyası olması ve başka sitelerden oynatmaya izin vermesi (CORS) gerekir.
- **YouTube**: YouTube videoları 3B perdeye yansıtılamaz (YouTube buna izin vermiyor); salonda köşede bir oynatıcıda açılır, **T** ile tam ekran olur. Oynat/duraklat herkese gider, zaman eşitlemesi yaklaşıktır.
- **Grafik**: Ayarlar → Grafik kalitesi. Zayıf bilgisayarlarda "Düşük" parlama efektini kapatır ve akıcılığı artırır.
