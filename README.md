# Goodgame Gangster Family Analyzer · v0.3.5

Chrome Manifest V3 · Mafia Reborn · Read-only game-data analysis / Salt okunur oyun verisi analizi

[🇹🇷 Türkçe](#türkçe) · [🇬🇧 English](#english)

## 🖼️ Panel / Popup

<img src="docs/panel.png" alt="Goodgame Gangster Family Analyzer v0.3.5 popup with fictional family and member data" width="352">

*TR: Görsel, güncel panelin HTML/CSS/JavaScript kodlarından çevrimdışı oluşturulmuştur. Tüm isimler, sıralamalar, puanlar, yüzdeler ve tarih örnektir; gerçek hesaptan alınmamıştır.*

*EN: This offline rendering uses the updated popup's HTML/CSS/JavaScript. All names, ranks, scores, percentages and dates are fictional examples, not real account data.*

---

## Türkçe

### 🎯 Proje hakkında

Goodgame Gangster Family Analyzer, Mafia Reborn oyununda aile üyelerinin bağış ve aktivite bilgilerini özetleyen, aile sıralamasındaki rakipleri üye seviyelerine göre karşılaştıran bir Chrome eklentisidir. Oyun hesabındaki verileri değiştirmez; savaş başlatmaz, bağış yapmaz ve satın alma işlemi gerçekleştirmez. Görünür oyun sayfalarını okuyarak çalışır.

### 📦 Kurulum

1. ZIP dosyasını çıkarın.
2. Chrome'da `chrome://extensions/` adresini açın.
3. Önceki Analyzer sürümü kuruluysa devre dışı bırakın veya kaldırın. Aynı klasör güncellendiyse eklentiyi yeniden yükleyin.
4. **Geliştirici modu** seçeneğini açın ve **Paketlenmemiş öğe yükle (Load unpacked)** ile `manifest.json` dosyasını içeren klasörü seçin.
5. Mafia Reborn oyun sekmesini yenileyin ve eklentinin panelini açın.

Gereksinimler: Chrome 118 veya üzeri, `https://mafiareborn.com/game/` altında açık bir oyun oturumu ve aile üyeliği. Ek paket, bağımlılık kurulumu, API anahtarı veya ayrı bir sunucu gerekmez.

### ⚙️ Özellikler ve kullanım

| Özellik | Davranış |
| --- | --- |
| 🪙 Gold Donated | En çok altın bağışlayan üç üye. Yalnızca yenileme simgesine basıldığında okunur. |
| 📈 Activity Today | Günlük aktivite puanı en yüksek üç üye. Yalnızca yenileme simgesine basıldığında okunur. |
| 🔻 300 puan altı | Activity Today tablosundaki Points başlığının yanındaki ok ile 0–299 puanlı bütün üyeler düşükten yükseğe gösterilir. 300 dahil değildir. Tekrar basınca ilk üçe dönülür. Son başarılı aktivite okuması kullanılır; yeni oyun isteği başlatılmaz. |
| 🔄 Manuel yenileme | Sağ üstte `v0.3.5` altında bulunan yenileme düğmesi Gold Donated ve Activity Today verilerini birlikte yeniden okur. Seçili sekmeye, son başarılı kontrol zamanına veya önceki kısmi okuma önbelleğine bağlı değildir. |
| ⚔️ Analyze Opponents | Mevcut aileye göre ±20 sıra aralığındaki rakipleri manuel analiz eder. |
| 🛡️ Savaş durumu | Sıralama anında Defending durumundaki aileler hariç tutulur. Sıralama düğmesinden açılırken Defending olduğu fark edilen aile de sonuçlardan çıkarılır. Attacking durumu simgeyle gösterilir. |
| 📊 İlerleme | Adaylar aranırken belirsiz ilerleme, sonrasında kontrol edilen/uygun aile sayısı ve yüzde. Başarısız deneme kontrol edilmiş sayılır, başarılı analiz sayılmaz. Kısmi analizde Retry failed families kullanılabilir. |
| 👥 Aile kartı ve sonuçlar | Kendi aile adı, sırası, üye sayısı ve rakip tahminleri. Sonuçlar Family rank, Highest win rate veya Lowest win rate ile sıralanabilir. |
| 📋 Oyun içi sütun | Family Ranking tablosuna Est. win % sütununu ekler. Kendi aile için Own, uygun sonuç yoksa veya rakip Defending ise tire gösterilir; oyun satırları silinmez. |

Yenileme düğmesi bir işlem devam ederken veya ana oyun sekmesi hazır değilken kullanılamaz. Altın ve aktivite aynı üye tooltip'inden tek geçişte okunur. Başarılı sonuç tamamlanmadan önce eski liste korunur (aile değişikliği algılanırsa önceki ailenin verileri temizlenir). Hata durumunda aynı yenileme simgesine tekrar basarak tüm üyeleri yeniden okuyun. Oyun açılışı, sayfa değişikliği, sekme etkinleşmesi, panel açılışı ve saatlik zamanlayıcılar Gold/Activity okuması başlatmaz. Gold Donated ve Activity Today düğmeleri yalnızca son sonuçların görünümünü değiştirir.

### 📐 Rakip seçimi ve hesaplama

Oyun kuralı: **Choose a family within 20 ranking positions.**

- Kendi aile sırası `r` olmak üzere rakip için `0 < |rakip sırası - r| ≤ 20` koşulu uygulanır.
- Alt sınır `max(1, r - 20)`, üst sınır `r + 20` olur. İki uç da dahildir. Mevcut aile hariçtir; en fazla 40 aday olabilir. Sıralamanın başlangıcı/sonu ve Defending durumları bu sayıyı azaltabilir.
- Örneğin 50. sıradaki bir aile için 30–70 arasındaki sıralar taranır. 50. sıra çıkarılır; 29 ve 71 dahil edilmez.

Mevcut seviye karşılaştırma algoritması değiştirilmemiştir. Her iki ailenin seviyeleri ayrı ayrı yüksekten düşüğe sıralanır. En yüksek seviyeli üye rakibin en yüksek seviyeli üyesiyle eşleştirilir ve bu şekilde devam edilir. Yalnızca küçük kadronun üye sayısı kadar çift kullanılır; eşleşmeyen üyeler hesap dışıdır.

```text
n = min(kendi üye sayısı, rakip üye sayısı)
Tahmin (%) = (100 / n) × Σ(kendi seviye[i] / (kendi seviye[i] + rakip seviye[i]))
```

Sonuç bir ondalık basamağa yuvarlanır. Örnek: kendi seviyeleri `[60, 20, 10]`, rakip seviyeleri `[40, 30]` ise `n = 2`; `(60% + 40%) / 2 = 50.0%`. Bu değer yalnızca seviyelerden türetilen bir karşılaştırma tahminidir; kalibre edilmiş gerçek savaş kazanma olasılığı değildir. Üye rolü, oyuncu sırası, ekipman ve diğer savaş etkenleri hesaplamaya dahil değildir.

### 🧩 Dosya yapısı ve teknik mimari

```text
GoodgameGangsterFamilyAnalyzer-v0.3.5/
├── manifest.json     # Manifest V3, izinler, giriş noktaları
├── background.js     # Service worker, zamanlama, okuma ve tarama işleri
├── dom.js            # Oyun sayfalarının DOM/tooltip okuyucusu
├── model.js          # Saf hesaplama, filtreleme ve sıralama fonksiyonları
├── content.js        # Family Ranking üzerindeki tahmin sütunu
├── popup.html        # Panel yapısı
├── popup.css         # Panel görünümü
├── popup.js          # Panel olayları, durum ve sonuçların gösterimi
├── icons/            # Mevcut PNG ve SVG simgeleri
├── docs/panel.png    # Yapay verili panel ekran görüntüsü
└── README.md         # Türkçe/İngilizce dokümantasyon ve geliştirme raporu
```

**İş akışları**

- **Gold / Activity:** Yalnızca yenileme simgesinin `family-analyzer:refresh` mesajıyla başlatılan `background.js` içindeki `tick()` ve `MainPages`, etkin ana oyun sekmesinde kendi aile sayfasına geçer. `dom.js` üye listesini doğrular, görünür tooltip değerlerini sentetik hover olaylarıyla okur. Gerçek fare işaretçisi hareket ettirilmez, ancak üye listesi kaydırılabilir. Kontrol bittikten sonra önceki sayfa geri yüklenir; kullanıcı manuel başka sayfaya geçtiyse onun seçimi ezilmez. Aynı üyeden iki değer okunur ve eksiksiz kadro doğrulanmadan yeni liderlik tablosu yayınlanmaz.
- **Opponent scan:** `scan()` → `findRanks()` → `opponents()` → `familyLevels()` → `matchup()`. Mevcut ana oyun sekmesi gezdirilmez. Tek bir odaklanmamış, küçültülmüş Chrome penceresinde sıralama sayfaları (8 aile/sayfa) ve rakip kadroları sırayla okunur; iş tamamlandığında veya hata verdiğinde worker temizlenir. Pencere küçültülmüş durumdan çıkarsa yalnızca worker penceresi yeniden küçültülür; başarısız olursa en fazla üç denemeden sonra mevcut kısmi sonuçlar korunur ve analiz durdurulur. Sıralama tablosu 30 saniye sonunda hâlâ boşsa veya yüklenmediyse aynı izole worker penceresi odaklanmadan normal boyuta alınır ve 10 saniye daha beklenir; gerekirse aynı sayfa bir kez yenilenir. Bu kurtarma yolundan sonra worker analiz boyunca yeniden küçültülmez ve iş sonunda kapatılır. Aile adı, lider ve kadro kimliği kontrolleri mevcuttur. Sıralama ipucu önceki analizden veya ana sekmede açık Family Ranking tablosundan elde edilebilir.
- **Arayüz:** Panel `chrome.runtime.sendMessage` üzerinden durum ve işlem isteği gönderir. `chrome.storage.onChanged` paneli günceller. `content.js` tamamlanmış/kısmi analiz sonucunu oyunun mevcut sıralama tablosuna ekler; yerel DOM dışındaki bir veri kaynağını kullanmaz.

**Korunan teknik sınırlar**

| Ayar | Değer |
| --- | --- |
| Rakip sıra aralığı (`RANGE`, `model.js`) | 20 (önceki 15) |
| Gold/Activity kontrolü | Yalnızca manuel yenileme; otomatik zamanlayıcı yok |
| Rakip analizi tekrar kullanım süresi (`RETRY_AGE`) | 600.000 ms / 10 dk |
| Rakip navigasyon aralığı (`NAV_DELAY`) | En az 650 ms |
| Sıralama arama limiti (`MAX_RANK_PAGES`) | 24 sayfa (keşif dahil) |
| Görünür hız sınırı/sunucu/erişim hatası sonrası bekleme | 300.000 ms / 5 dk |
| Eşzamanlı işler | Tek iş (`job`) |
| Rakip URL önbelleği | En son 90 kayıt |
| Kadro/tooltip yerel okuma | Sınırlı süreli bekleme ve sıralı okuma; üç ardışık başarısızlıkta ilgili tarama durabilir. |

Bu kontroller oyunun kendi oluşturduğu ağ isteklerini yönetmez. Rakip taramasında yeniden deneme, kendi aile seviyeleri ve rakip kimliği uyumlu ise on dakika içindeki doğrulanmış sonuçlardan yararlanabilir. Gold/Activity yenilemesi her seferinde tüm üyeleri yeniden okur; kısmi okuma taslağı kullanılmaz.

### 🔒 Gizlilik ve GitHub paylaşımı

- Paket içindeki bütün kaynak kodları, manifest, PNG/SVG simgeler, metinler, dosya listesi ve arşiv/görsel metadata alanları incelendi. Sabit kişisel oyuncu adı, gerçek aile adı/kimliği, e-posta, parola, API anahtarı, erişim anahtarı, çerez, oturum kimliği, özel dosya yolu veya kişisel veri dışa aktarımı tespit edilmedi.
- Eklenti çalışırken aile/üye adları, seviyeler, bağışlar, aktiviteler, sonuçlar, dinamik aile bağlantıları, sekme kimlikleri ve rastgele yerel oturum anahtarı gibi oyun verilerini `chrome.storage.session` içinde tutar. Bunlar dağıtım ZIP'ine dahil değildir. Bu depolama geçicidir; gerçek oyun sekmesi kapanınca veya oyun dışına çıkınca ilgili sekme kaydı temizlenir. Chrome tarayıcı oturumunun sona ermesi veya eklentinin yeniden yüklenmesi de session verilerini temizler.
- Telemetri, üçüncü taraf analiz servisi, harici veri gönderimi, uzak kod yükleme veya doğrudan özel oyun API çağrısı tespit edilmedi. Oyun gezinmeleri ve tıklamalar oyunun kendi normal isteklerini oluşturabilir. Manifest erişimi `https://mafiareborn.com/*` ile sınırlıdır; içerik betikleri yalnızca `/game/*` altında çalışır.
- `storage`: geçici sonuçlar; `alarms`: yalnızca iş izleme ve kesilen işlerin durum kurtarması; `scripting`: gerekirse worker sekmesine yerel DOM okuyucusunu yeniden bağlama. Yeni izin eklenmedi.
- Özel çalışma notu `YAPILACAKLAR.txt` dağıtımdan çıkarıldı; gerekli bilgiler bu README'de toplandı. Gerçek hesap görseli yerine örnek verili panel görseli kullanıldı. ZIP yeniden oluşturulurken arşivdeki kullanıcı/grup ve eski dosya zaman damgası alanları taşınmadı. Test fixture'ları ve geçici test betikleri dağıtıma eklenmedi.

**Yayın notu:** İnceleme bu paketin mevcut içeriğiyle sınırlıdır; hesap, tarayıcı profili veya daha önce oluşturulmuş Git geçmişi incelenmemiştir. Public repo'ya koymadan önce oyun kurallarını ve simge/görsel kullanım haklarını kontrol edin. Lisans seçimi belirtilmediğinden yeni bir LICENSE dosyası eklenmedi. Chrome Web Store yayını için gerekli açıklamalar ayrıca değerlendirilmelidir.

### 🛠️ Geliştirme raporu — v0.3.5

Bu bölüm sonraki geliştirme sohbetlerinde mevcut durumun ve korunacak davranışların referansı olarak kullanılabilir.

| Dosya | Yapılan değişiklik |
| --- | --- |
| `model.js` | `RANGE = 15` → `RANGE = 20`. `opponents()` ve arka plandaki sayfa keşfi aynı sabiti kullandığı için iki taraf da ±20 aralığına geçti. Hesaplama formülü değişmedi. |
| `background.js` | `family-analyzer:refresh` mesajı ve `tick(id)` (initially `tick(id, force=false, refresh=false)`) içinde tam okuma yolu eklendi. Gold ve Activity birlikte, zaman/önbellek engeli olmadan okunur. İzinli popup göndericisi, aktif sekme, tek iş ve sunucu bekleme kontrolleri korunur. İlk manuel yenileme güncellemesinde Retry ve otomatik kontrol korunmuştu; aşağıdaki manuel kontrol güncellemesi bunların yerine yalnızca yenileme simgesini kullanır. |
| `popup.html` | Sürüm yazısının hemen altına erişilebilir isim ve tooltip içeren yenileme SVG düğmesi eklendi. |
| `popup.css` | Yalnızca sürüm ve yenileme düğmesinin hizalama, boyut, renk ve hover stilleri eklendi. |
| `popup.js` | Düğmenin `refresh` mesajını göndermesi ve bağlantı/veri hazır olma/iş durumu ile devre dışı kalması eklendi. |
| `README.md`, `docs/panel.png` | Bu çift dilli rapor ve örnek verili ekran görüntüsü eklendi/güncellendi. |
| `YAPILACAKLAR.txt` | Tek dokümantasyon dosyası istenmesi ve gereksiz çalışma notunun public pakete girmemesi nedeniyle dağıtımdan kaldırıldı. |

**Rakip analizi hata düzeltmesi (v0.3.5):** `Background window is no longer minimized. Retry.` hatasını üreten `Pages.pace()` kontrolü orijinal ve önceki public ZIP içinde aynıydı. `Pages.ensureMinimized()` artık pencere açılırken ve rakip/sıralama gezinmelerinden önce pencere durumunu doğrular. Gerekirse yalnızca worker penceresini en fazla üç kez küçültmeyi dener; her denemede 250 ms aralıklarla en fazla üç kez durumu kontrol eder. Başka sekmeler içeren bir pencere küçültülmez. Ana oyun sekmesi, 650 ms gezinme aralığı, ±20 kuralı, kadro doğrulaması ve hesaplama değişmedi. Chrome pencereyi küçültmeye izin vermezse kısmi sonuçlar korunur. Hatanın tarayıcıdaki kesin tetikleyicisi canlı oturumda doğrulanmamıştır.

**Manuel Gold/Activity güncellemesi (v0.3.5):** `dueKinds()`, `scheduleActivity()` ve otomatik saatlik kontrol kaldırıldı. Açılışta önceki sürümün sekme bazlı zamanlayıcıları temizlenir. `consider()` yalnızca mevcut durumun kurtarılmasını ve sekme temizliğini yapar; veri okuması başlatmaz. `tick(id)` yalnızca paneldeki yenileme simgesinin gönderdiği `family-analyzer:refresh` mesajıyla çalışır ve her iki tabloyu tek geçişte doldurur. Gold/Activity için ayrı Retry düğmesi ve mesajı kaldırıldı; hata sonrası tekrar yenileme simgesi kullanılır. Panel etiketi `Manual` oldu. Rakip analizinin iş izleme zamanlayıcısı, `Retry failed families`, ±20 kuralı ve pencere düzeltmesi korunur.

**Boş sıralama tablosu hata düzeltmesi (v0.3.5):** `ranking: Ranking: 0/0 valid rows.` mesajı sıralama tablosunun bulunmasına rağmen hiçbir veri satırının okunmadığını belirtir; kesin canlı neden bilinmemektedir. `Pages.readRanking()` mevcut 30 saniyelik doğrulamalı bekleme süresinden sonra yalnızca boş veya yüklenmemiş tablo için kurtarma uygular. İzole worker normal pencere durumuna alınır (`focused:false`), mevcut sayfaya 10 saniye ek süre verilir ve hâlâ boşsa aynı sıralama sayfası yalnızca bir kez yenilenip mevcut süreyle yeniden okunur. Doğru sayfa, tek worker sekmesi ve mevcut aile/kadro doğrulamaları korunur. Boş tablo, sıralamanın sonu veya geçerli sonuç olarak kabul edilmez. Hata sürerse ilgili sıra aralığı açıkça bildirilir. Sunucu hız sınırı/erişim kısıtı kurtarma yolunu tetiklemez. Normal worker penceresi ekranda görünebilir; ana oyun sekmesinin adresi değiştirilmez. Bu güncellemede yalnızca `background.js` ve `README.md` değiştirildi.

**Değiştirilmemesi gereken mevcut davranışlar:** `manifest.json`, `dom.js`, `content.js` ve `icons/` dosyaları bayt düzeyinde korunmuştur. Sürüm numarası 0.3.5, `schema:4`, mevcut seviye algoritması, Gold/Activity yalnızca manuel yenileme kuralı, tooltip okuyucu, düşük aktivite filtresi, rakip pencere yönetimi (yukarıdaki hata düzeltmeleri hariç), sıralama önbelleği, progress ve sonuç kartları korunmuştur. Yeni geliştirmede yalnızca açıkça istenen alanlar değiştirilmelidir.

**Bilinen sınırlar / sonraki geliştirmede göz önünde bulundurulacaklar (bu sürümde değiştirilmedi):**

- Chrome küçültülmüş worker penceresini yavaşlatabilir veya askıya alabilir; pencere görev çubuğunda görünebilir. Pencere durumu kurtarma işlemi Chrome'un askıya aldığı sekmeleri veya kalıcı küçültme hatalarını çözmez. Normal pencereye geçiş ve tek yenileme de kalıcı boş sıralama tablosunu veya değişmiş oyun DOM yapısını garanti olarak çözmez.
- Sıralama veya üye sayfasının HTML/İngilizce etiketleri değişirse DOM okuma başarısız olabilir. Tooltip kontrolünde imleci üye listesinden uzak tutun ve diğer oyun otomasyonlarını durdurun.
- 24 sıralama sayfası üst sınırı uzak sıralarda veya ±20 sınırının üst kısmında keşfi durdurabilir. Gerekirse kendi ailenizin bulunduğu Family Ranking sayfasını açıp tekrar analiz edin.
- Defending bilgisi tarama anına aittir. Doğrudan/önbellekten açılan rakip bağlantısı sıralama düğmesini tekrar tıklamadığı için sonradan değişen savaş durumu her rakip için yeniden doğrulanmayabilir. Oyun içi sütun o an görünen Defending satırında tahmini gizler. Canlı durum garantisi yoktur.
- Seviye tahmini gerçek savaş olasılığı değildir. Mevcut formül ve zamanlama davranışı kullanıcı isteği dışında yeniden tasarlanmadı.

### ✅ Doğrulama

- Boş sıralama düzeltmesinde 7 yeni yerel Node senaryosu geçti: kısa süreli boş tablonun ek gezinme olmadan yüklenmesi, normal pencereye geçişle 40/40 analiz, sonraki boş sayfanın tek yenilemeyle kurtarılması (Defending ve iki gezinme yolu korunarak), kalıcı boş sayfada doğru sıra aralığıyla durma, yüklenmemiş tablo kurtarması, başka sekme içeren pencerenin korunması ve sunucu hız sınırında ek yenileme yapılmaması. Önceki 6 rakip taraması ve 11 manuel kontrol/model test grubu da yeniden geçti (toplam 24 grup). Chrome API ve oyun DOM yanıtları taklit edildi; canlı oyunda test yapılmadı.

- Manuel kontrol güncellemesinde 11 yerel Node test grubu geçti: ilk oyun açılışı, panel açılışı, sekme ve sayfa değişiklikleri, eski ve süresi dolmuş zamanlayıcılar, kesilen işin yalnızca durum kurtarması, eski stat Retry mesajının reddi, iki tablonun manuel yenilemesi, hata sonrası tekrar manuel okuma ve mevcut güvenlik/tek iş kontrolleri. Altı rakip taraması regresyon senaryosu da geçti; normal ve pencere durumu değişen analizler 40/40 tamamlandı. Çevrimdışı panel testi `Manual` etiketini ve yalnızca yenileme simgesinden okuma isteği gönderilmesini doğruladı. Aşağıdaki önceki test kayıtları tarihsel geliştirme geçmişidir.

- Dokuz ek yerel Node regresyon senaryosu geçti: orijinal ±15 tarama, eski iki ZIP'te aynı pencere hatasının yeniden üretilmesi, normal ±20 tarama (40/40), her rakip sonrası pencere durumunun değişmesi (40/40), gecikmeli küçültme ve geçici API hatası (Defending ve iki gezinme yolu dahil), kalıcı hata için sınırlı deneme/temizlik, kısmi sonuçlardan Retry ile tamamlama ve başka sekmeler bulunan pencerenin küçültülmemesi. Chrome API'leri ve oyun sayfaları taklit edildi; önceki sekiz test grubu da yeniden geçti.
- Beş JavaScript dosyası için Node.js sözdizimi kontrolü geçti.
- Sekiz yerel Node test grubu geçti: ±20 sınırları (dahil uçlar, 40 aday, sıralama başı/sonu, kendi aile hariç, tekrar eden sıralar), mevcut eşleştirme formülü ve eşit olmayan kadrolar, ilk üç/300 altı/sıralama/Defending fonksiyonları, otomatik zamanlama ve Gold Retry, `findRanks()` sayfalaması, iki tablonun manuel yenilemesi ve eski taslağın kullanılmaması, hata sonrası eski sonuçların korunması ve Retry, etkin sekme/tek iş/gönderici/sunucu bekleme kontrolleri. Arka plan testlerinde Chrome API'leri taklit edildi.
- Chromium'da panelin kaynaklarından oluşturulan çevrimdışı önizleme doğrulandı: yenileme düğmesinin konumu, mesajı, çalışma sırasında devre dışı kalması, iki tablonun güncellenmesi, filtre değişiminin ek istek oluşturmaması ve reddedilen yenileme sonrası düğmenin tekrar etkinleşmesi. Görsel bu testte yapay verilerle alındı; tarayıcı API'leri taklit edildi.
- Canlı Mafia Reborn oturumunda veya kurulmuş Chrome eklentisinde uçtan uca test yapılmadı. Gerçek tooltip yapısı, oyun gezinmesi ve sunucunun ±20 davranışı oyun içinde ayrıca doğrulanmalıdır. Testler oyun sunucusuna istek göndermedi.

---

## English

### 🎯 About

Goodgame Gangster Family Analyzer is a Chrome extension for Mafia Reborn that summarizes family donations and daily activity and compares nearby families using member levels. It does not modify game-account data, start battles, donate or purchase resources. It reads visible game pages.

### 📦 Installation

1. Extract the ZIP.
2. Open `chrome://extensions/` in Chrome.
3. Disable or remove the previous Analyzer. If updating the same unpacked folder, reload the extension.
4. Enable **Developer mode**, select **Load unpacked**, and choose the folder containing `manifest.json`.
5. Reload the Mafia Reborn game tab and open the popup.

Requirements: Chrome 118 or later, an active game session under `https://mafiareborn.com/game/`, and family membership. No additional packages, dependencies, API keys or separate server are required.

### ⚙️ Features and usage

| Feature | Behavior |
| --- | --- |
| 🪙 Gold Donated | Top three donors; read only when the refresh icon is clicked. |
| 📈 Activity Today | Top three daily activity scores; read only when the refresh icon is clicked. |
| 🔻 Below 300 points | Use the arrow next to Points to show all members with 0–299 points in ascending order; 300 is excluded. Click again to return to the top three. Uses the last complete activity result without extra game requests. |
| 🔄 Manual refresh | The refresh button below `v0.3.5` rereads both Gold Donated and Activity Today in one pass, regardless of selected mode, last successful check or previous partial-read cache. |
| ⚔️ Analyze Opponents | Manually compares rival families within ±20 ranking positions. |
| 🛡️ War status | Families marked Defending in the ranking snapshot are excluded. A rival found defending when its ranking button is opened is also removed. An icon indicates Attacking. |
| 📊 Progress | Indeterminate while discovering eligible opponents, then checked/eligible count and percentage. Failed attempts count as checked, not successfully analyzed. Retry failed families is available for partial scans. |
| 👥 Family card and results | Own family name, rank and member count. Sort results by Family rank, Highest win rate or Lowest win rate. |
| 📋 In-game column | Adds Est. win % to Family Ranking. Displays Own for the current family and a dash if no result is available or the rival is defending. Original game rows remain intact. |

The refresh button is disabled while a job is running or the main game tab is unavailable. Both values are read from each member's tooltip in a single pass. Previous complete results are retained until a new complete read succeeds (unless a family change invalidates them). If a check fails, click the refresh icon again to start a fresh full read. Opening the game or popup, navigating, activating a tab or elapsed time does not start stat reads. The Gold Donated and Activity Today buttons only switch the displayed results.

### 📐 Opponent selection and calculation

Game rule: **Choose a family within 20 ranking positions.**

- For own family rank `r`, an opponent must satisfy `0 < |opponent rank - r| ≤ 20`.
- The inclusive interval is `max(1, r - 20)` through `r + 20`, excluding own rank, with up to 40 candidate rivals. Ranking boundaries and Defending exclusions may reduce this number.
- Example: rank 50 checks ranks 30–70, excluding 50. Ranks 29 and 71 are outside the range.

The existing level calculation is unchanged. Sort both rosters independently by level, highest to lowest. Pair strongest with strongest, then the next strongest, and so on. Only the smaller roster's number of pairs is used; unmatched members are excluded.

```text
n = min(own member count, rival member count)
Estimate (%) = (100 / n) × Σ(own level[i] / (own level[i] + rival level[i]))
```

The result is rounded to one decimal. Example: own levels `[60, 20, 10]`, rival levels `[40, 30]`; `n = 2`, `(60% + 40%) / 2 = 50.0%`. This is a level-derived estimate, not a calibrated battle-win probability. Roles, player ranks, equipment and other battle factors are not part of this formula.

### 🧩 Architecture

| File | Responsibility |
| --- | --- |
| `manifest.json` | Manifest V3, permissions and entry points |
| `background.js` | Service worker, scheduling, stat reads and opponent scans |
| `dom.js` | Game DOM, roster and tooltip reader |
| `model.js` | Pure calculation, filtering and sorting functions |
| `content.js` | Est. win % column on the Family Ranking page |
| `popup.html`, `popup.css`, `popup.js` | Popup structure, styling, messages and rendering |
| `icons/` | Existing PNG/SVG icons |
| `docs/panel.png` | Offline popup screenshot with fictional data |
| `README.md` | Bilingual documentation and development report |

**Reading workflows**

- **Gold / Activity:** Triggered only by the refresh icon's `family-analyzer:refresh` message, `tick()` and `MainPages` use the active main game tab. `dom.js` verifies the roster and reads visible tooltip values using synthetic hover events. The physical pointer is not moved, but the list may scroll. The previous page is restored unless the user navigated elsewhere. Both stats are read together, and new leaderboard results are published only after a complete verified roster read.
- **Opponent scan:** `scan()` → `findRanks()` → `opponents()` → `familyLevels()` → `matchup()`. One unfocused, minimized Chrome window sequentially visits ranking pages (eight families per page) and rival rosters without navigating the main tab. The worker is cleaned up on completion or error. If the worker leaves the minimized state, only the worker window is minimized again; after at most three unsuccessful attempts, the scan stops and retains partial results. If the ranking table is still empty or missing after 30 seconds, the same isolated worker is restored without requesting focus and given another 10 seconds to load; if necessary, the same page is reloaded once. After this recovery path the worker remains unminimized for the rest of the scan and is closed at the end. Family/leader/roster identity checks are retained. A ranking hint can come from a prior scan or the Family Ranking page in the main tab.
- **Interface:** The popup sends messages via `chrome.runtime.sendMessage` and updates via `chrome.storage.onChanged`. `content.js` displays completed or partial results in the game's existing ranking table using the local DOM.

**Preserved technical settings**

| Setting | Value |
| --- | --- |
| `RANGE` | 20 (previously 15) |
| Gold/Activity checks | Manual refresh only; no automatic schedule |
| `RETRY_AGE` (opponent scan) | 600,000 ms / 10 min |
| `NAV_DELAY` | At least 650 ms between rival navigations |
| `MAX_RANK_PAGES` | 24 pages, including discovery |
| Visible rate-limit/server/access error pause | 300,000 ms / 5 min |
| Concurrent jobs | One (`job`) |
| Rival URL cache | Last 90 entries |
| Roster / tooltip reads | Bounded waits, sequential reading; three consecutive failures can stop a read loop. |

These safeguards do not control requests made by the game itself. Retry may reuse verified opponent results up to ten minutes old when own levels and opponent identity still match. Gold/Activity refresh always rereads every member; partial stat reads are not reused.

### 🔒 Privacy and public repository readiness

- All included source, manifest, PNG/SVG icons, text, archive entries and image/archive metadata were inspected. No hardcoded personal player/family name or identifier, email, password, API key, access key, cookie, session identifier, private path or personal-data export was found.
- At runtime, family and member names, levels, donations, activity scores, results, dynamic family URLs, tab identifiers and a randomly generated local session key are held in `chrome.storage.session`. These runtime values are not included in the ZIP. Tab-specific data is cleared when the game tab closes or leaves the game. Browser-session termination or extension reload also clears session storage.
- No telemetry, third-party analytics, external data upload, remote-code loading or direct private game API requests were found. Normal game navigation and interactions can trigger the game's own requests. Manifest host access is restricted to `https://mafiareborn.com/*`; content scripts run under `/game/*` only.
- Permissions: `storage` for temporary results; `alarms` for job monitoring and interrupted-job recovery only; `scripting` to rebind the local DOM reader if needed. No new permissions were added.
- The private working note `YAPILACAKLAR.txt` was removed from the distribution. Its relevant instructions are consolidated here. The screenshot contains only fictional examples. The ZIP was rebuilt without original user/group metadata or file timestamps. Test fixtures and temporary test scripts are not distributed.

**Publishing note:** This inspection covers the supplied package only, not an account, browser profile or pre-existing Git history. Verify game rules and icon/image usage rights before public distribution. No LICENSE was added because no license was specified. Chrome Web Store disclosures require separate review.

### 🛠️ Development report — v0.3.5

Use this section as a technical handoff for future development conversations.

| File | Change |
| --- | --- |
| `model.js` | `RANGE = 15` → `RANGE = 20`. Both `opponents()` and background rank discovery use the same constant; the level formula is unchanged. |
| `background.js` | Added `family-analyzer:refresh` and a full-read path in `tick(id)` (initially `tick(id, force=false, refresh=false)`). Both boards refresh regardless of timing or cached draft. Existing sender, active-tab, single-job and server-pause checks remain. The initial manual-refresh update retained explicit Retry and automatic timing; the manual-only update below replaces both with the refresh icon. |
| `popup.html` | Added an accessible refresh SVG button immediately below the version label. |
| `popup.css` | Added only version/button alignment, size, color and hover styling. |
| `popup.js` | Wired the refresh message and disabled state for disconnected/unready/busy sessions. |
| `README.md`, `docs/panel.png` | Added/updated this bilingual handoff and the synthetic screenshot. |
| `YAPILACAKLAR.txt` | Removed the redundant working note to keep a single documentation file and a clean public package. |

**Opponent scan bug fix (v0.3.5):** The `Pages.pace()` guard producing `Background window is no longer minimized. Retry.` was identical in the original and previous public ZIP. `Pages.ensureMinimized()` now verifies the window state at creation and before opponent/ranking navigation. If necessary, it retries minimizing only the worker window up to three times, polling up to three times at 250 ms intervals after each attempt. A window containing other tabs is not minimized. The main game tab, 650 ms navigation spacing, ±20 rule, roster verification and calculation are unchanged. If Chrome refuses to minimize the worker, partial results are retained. The exact trigger on the live browser has not been verified.

**Manual-only Gold/Activity update (v0.3.5):** Removed `dueKinds()`, `scheduleActivity()` and automatic hourly checks. Legacy per-tab alarms are cleared on startup. `consider()` only recovers existing state and handles tab cleanup; it does not start data reads. `tick(id)` runs only through the popup refresh icon's `family-analyzer:refresh` message and reads both boards in a single pass. Removed the separate stat Retry button and message; click the refresh icon again after an error. The frequency label now reads `Manual`. Opponent job monitoring, `Retry failed families`, the ±20 rule and the window-state fix are preserved.

**Empty ranking table fix (v0.3.5):** `ranking: Ranking: 0/0 valid rows.` means the ranking table was found but no data rows were read; the exact live cause is unknown. `Pages.readRanking()` recovers only from an empty or missing table after the existing 30-second validated wait. It restores the isolated worker (`focused:false`), allows 10 additional seconds for the current page, and, if still empty, reloads the same ranking page just once before the usual bounded read. Correct-page, single-worker-tab, family and roster identity checks remain. An empty table is not treated as a verified end of the ranking or a valid result. Persistent errors report the affected rank range. Rate limits and access restrictions do not trigger recovery. The normal worker window may be visible; the main game tab is not navigated. Only `background.js` and `README.md` changed in this update.

**Preservation constraints:** `manifest.json`, `dom.js`, `content.js` and all existing icons are byte-for-byte unchanged. Version 0.3.5, `schema:4`, the level-based formula, manual-only Gold/Activity refresh, tooltip reader, low-activity filter, rival worker-window management (except the recovery fixes above), rank/URL caching, progress and result cards remain unchanged. Future edits should be limited to explicitly requested areas.

**Known limitations / future considerations (not changed in this revision):**

- Chrome can throttle or suspend the minimized worker; the window may appear in the OS taskbar. Window-state recovery does not resolve suspended tabs or persistent minimization failures. Restoring the window and reloading once cannot guarantee recovery from a persistently empty ranking table or changed game DOM.
- Changes to the game's HTML or English labels can break the DOM reader. During tooltip checks keep the pointer off the member list and pause other game automation.
- The 24-page search cap can stop discovery at distant ranks or near the upper edge of the expanded range. Open the Family Ranking page containing your family to provide a rank hint and analyze again.
- Defending reflects the scan snapshot. Direct/cached rival URLs do not repeat the ranking-button check, so later changes in status may not be revalidated for every rival. The in-game column hides estimates for currently displayed Defending rows. Live status is not guaranteed.
- The level-derived estimate is not an actual battle probability. The formula and timing were not redesigned outside the requested changes.

### ✅ Verification

- Seven new local Node scenarios passed for empty-ranking recovery: briefly empty table with no extra navigation, 40/40 analysis after restoring the worker, later empty page recovered with one reload (preserving Defending exclusions and both navigation paths), bounded persistent-empty failure with exact rank range, missing-table recovery, protection of windows containing other tabs, and no extra reload on rate limit. All six previous scan scenarios and eleven manual/model test groups also passed again (24 groups total). Chrome APIs and game DOM responses were mocked; no live-game test was performed.

- For the manual-only update, 11 local Node test groups passed: first game load, popup open, tab/page changes, legacy and expired alarms, state-only interrupted-job recovery, rejection of the old stat Retry message, manual refresh of both boards, manual refresh after an error, and existing safety/concurrency guards. Six opponent-scan regression scenarios also passed; normal and repeatedly restored-window scans completed 40/40. The offline popup test verified the `Manual` label and that only the refresh icon sends the stat-reading request. The earlier test records below are historical development notes.

- Nine additional local Node regression scenarios passed: original ±15 scan, reproduction of the same window error in both earlier ZIPs, normal ±20 scan (40/40), repeated window restoration after opponent reads (40/40), delayed minimization and transient API rejection (including Defending and both navigation paths), bounded failure/cleanup, Retry completion with partial-result reuse, and protection of windows containing other tabs. Chrome APIs and game pages were mocked; the previous eight test groups also passed again.
- Node.js syntax checks passed for all five JavaScript files.
- Eight local Node test groups passed: inclusive ±20 boundaries (40 candidates, own rank excluded, ranking edges, duplicates), strongest-first pairing and unequal rosters, top-three/under-300/sorting/Defending helpers, automatic timing and Gold Retry, `findRanks()` pagination, manual refresh of both cached boards without draft reuse, retention of previous complete results on failure and Retry recovery, and active-tab/single-job/sender/server-pause guards. Chrome APIs were mocked for background tests.
- An offline Chromium rendering of the popup source passed UI checks: refresh button placement, message dispatch, busy disablement, both board updates, no extra request when toggling the filter, and button recovery after a rejected refresh. The screenshot was captured during this test with fictional data and mocked browser APIs.
- End-to-end testing in an installed Chrome extension or a live Mafia Reborn session was not performed. Real tooltip structure, game navigation and server-side ±20 behavior still need live validation. Tests made no requests to the game server.
