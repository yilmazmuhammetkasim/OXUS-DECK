<div align="center">

<img src="docs/images/logo.png" alt="OXUS DECK Logo" width="108" height="108" />

# OXUS DECK

**Eski veya yeni herhangi bir Android tableti / telefonu, gecikmesiz bir OBS, Soundboard ve Windows PC kontrol merkezine dönüştürün.**

[![Release](https://img.shields.io/github/v/release/yilmazmuhammetkasim/OXUS-DECK?style=for-the-badge&color=F97316&label=S%C3%BCr%C3%BCm)](https://github.com/yilmazmuhammetkasim/OXUS-DECK/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-10%20%26%2011-0D0F12?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/yilmazmuhammetkasim/OXUS-DECK/releases/latest)
[![Android](https://img.shields.io/badge/Android-4.4%20%E2%86%92%2015%2B-16A34A?style=for-the-badge&logo=android&logoColor=white)](https://github.com/yilmazmuhammetkasim/OXUS-DECK/releases/latest)
[![OBS](https://img.shields.io/badge/OBS%20Studio-WebSocket%20v5-2563EB?style=for-the-badge&logo=obsstudio&logoColor=white)](#3-obs-studio-ve-sistem-ayarları)

<br />

[**Windows Kurulum (.exe) ve Android (.apk) İndir →**](https://github.com/yilmazmuhammetkasim/OXUS-DECK/releases/latest)

<br />

<img src="docs/images/hero.jpg" alt="OXUS DECK — Windows PC ve Android Tablet Kontrol Merkezi" width="100%" />

</div>

---

## OXUS DECK Nedir?

**OXUS DECK**, yayıncılar, oyuncular ve içerik üreticileri için tasarlanmış **ultra hafif, sıfır gecikmeli** bir dokunmatik kontrol paneli (Stream Deck alternatifi) uygulamasıdır.

- **Eski tabletleri hayata döndürür:** Saf Java ile yazılmış ~1 MB boyutundaki Android uygulaması, **Android 4.4 KitKat'tan Android 15+'a kadar** tüm eski ve yeni tabletlerde ısınmadan ve kasmadan çalışır.
- **Tek tıkla USB kablo veya Wi-Fi bağlantı:** Bilgisayar uygulamasındaki tek bir butonla USB üzerinden otomatik köprü kurar — kod yazmadan, yayın boyunca cihazınızı şarj ederek sıfır gecikmeyle kullanırsınız.
- **Gecikmesiz Windows kontrolü:** Kalıcı arka plan komut motoru sayesinde ses açma/kısma, medya kontrolü, uygulama başlatma ve klavye kısayolları anlık tepki verir.

---

## Öne Çıkan Özellikler

| Kategori | Özellikler |
| :--- | :--- |
| **OBS Studio (v28+)** | Sahne geçişi (aktif sahne yeşil çerçeveyle görünür), mikrofon/ses susturma, kaynak gizleme, yayın/kayıt başlatma (çift dokunma korumalı) ve anlık klip (Replay Buffer) alma |
| **Soundboard** | 8 yerleşik efekt sesi + bilgisayardan sınırsız özel `.mp3` / `.wav` ses dosyası yükleme ve tek tuşla tüm sesleri susturma |
| **Windows PC & Medya** | Anlık sistem sesi aç/kıs/sustur, oynat/duraklat, parça değiştirme, özel klavye kısayolu kaydedici, uygulama/URL başlatma, ekran görüntüsü ve PC kilitleme |
| **Çoklu Adımlı Makrolar** | Tek tuşla milisaniye gecikmeli art arda işlemler (ör. *Yayını Başlat + Mikrofonu Aç + Oyun Sahnesine Geç*) |
| **Tam Görsel Özelleştirme** | 36 vektör stüdyo ikonu, 8 tuş rengi, **otomatik 160×160 px boyutlandırılan özel arka plan resimleri**, ikon/yazı gizleme ve 4×3 · 5×3 · 6×3 ızgara seçenekleri |
| **Profiller & Sayfalar** | Birden fazla profil (*Yayın Stüdyosu*, *Oyun Modu*, *Kurgu*), sınırsız sayfa ve `.oxusdeck` dosyasıyla ayarları yedekleme/paylaşma |

---

## Hızlı Kurulum (3 Adımda Başla)

1. [**Releases (Sürümler)**](https://github.com/yilmazmuhammetkasim/OXUS-DECK/releases/latest) sayfasına gidin ve iki dosyayı indirin:
   - **Windows Bilgisayar için:** `OXUS-DECK-1.0.0-Setup.exe` *(Kurulum)* veya `OXUS-DECK-1.0.0-Portable.exe` *(Kurulumsuz taşınabilir)*
   - **Android Tablet / Telefon için:** `OXUS-DECK.apk`
2. Windows uygulamasını bilgisayarınıza kurup açın; `OXUS-DECK.apk` dosyasını Android cihazınıza yükleyip açın.
3. Üst menüden **Cihaz Bağlantısı** sekmesine geçip **USB Kablo** veya **Wi-Fi** ile cihazınızı eşleştirin — tuşlarınız anında tablet ekranında görünecektir.

---

## Detaylı Görsel Kullanım Rehberi

### 1. Deck Stüdyo — Tuşları, İkonları ve Özel Resimleri Düzenleme

<img src="docs/images/studio.jpg" alt="OXUS DECK — Deck Stüdyo Ekranı" width="100%" />

**Deck Stüdyo**, tabletinizde görünecek tüm tuşları görsel olarak tasarladığınız ana çalışma alanıdır:

- **Sol Panel (Profiller, Sayfalar ve Aksiyon Kütüphanesi):**
  - Farklı senaryolar için ayrı **Profiller** (*Yayın Stüdyosu*, *Oyun Modu* vb.) ve her profilin içine ayrı **Sayfalar** (*OBS Ana*, *Soundboard*, *Medya & PC*) ekleyebilirsiniz.
  - Aksiyon Kütüphanesi'nden istediğiniz komutu tutup ortadaki tablet ızgarasındaki herhangi bir slota sürükleyip bırakabilirsiniz.
- **Orta Alan (Canlı Tablet Önizlemesi):**
  - **Izgara Boyutu:** Tablet ekranınızın boyutuna göre üst bardan `4×3`, `5×3` veya `6×3` düzenini seçin.
  - **Sürükle-Bırak:** **Düzenle** modunda tuşları birbirinin üzerine sürükleyerek yerlerini anında değiştirebilirsiniz.
  - **Canlı Test:** Üstten **Canlı Test** moduna geçerek tuşlara doğrudan bilgisayar ekranından basıp sesleri ve aksiyonları deneyebilirsiniz.
- **Sağ Panel (Tuş Denetçisi):**
  - Seçili tuşun **başlığını**, **alt etiketini**, **aksiyon ayarlarını**, **rengini** ve **36 vektör ikondan** istediğinizi seçin.
  - **Özel Tuş Arka Plan Resmi:** **Tuş Arka Plan Resmi** bölümünden bilgisayarınızdan herhangi bir PNG/JPG/WebP resmi seçin. Program resmi otomatik olarak **160×160 px** boyutuna kırpıp optimize eder ve tablette yuvarlatılmış köşelerle yüksek netlikte gösterir. İsterseniz **"İkonu Göster"** veya **"Yazıyı Göster"** seçenekleriyle sadece resmin görünmesini sağlayabilirsiniz.
  - **Çift Dokunma Koruması:** *Yayını Başlat/Durdur* gibi kritik tuşlarda yanlışlıkla basmayı önlemek için bu seçeneği açabilirsiniz.
- **Tablete Uygula:** Yaptığınız değişiklikler bağlı cihazlara otomatik olarak gönderilir; istediğiniz zaman sağ üstteki **Tablete Uygula** butonuna basarak anlık senkronize edebilirsiniz.

---

### 2. Cihaz Bağlantısı — USB Kablo (Tek Tıkla) ve Wi-Fi Eşleştirme

<img src="docs/images/pairing.jpg" alt="OXUS DECK — Cihaz Bağlantısı ve Eşleştirme Ekranı" width="100%" />

Tablet veya telefonunuzu bilgisayarınıza iki farklı modda bağlayabilirsiniz:

#### Seçenek A: USB Kablo Modu *(Önerilen — Sıfır Gecikme & Sürekli Şarj)*

1. Android cihazınızda **Geliştirici Seçenekleri → USB Hata Ayıklama** ayarını açın.
2. Veri aktarımını destekleyen bir USB kablo ile cihazınızı bilgisayara bağlayın *(ekranda "USB Hata Ayıklamaya İzin Ver" uyarısı çıkarsa onaylayın)*.
3. Tabletinizde **OXUS DECK** uygulamasını açın.
4. Bilgisayarda **Cihaz Bağlantısı → USB Kablo Modu** bölümüne gelip turuncu **`USB Cihazı Tara ve Bağla`** butonuna tıklayın.
5. **Android 4.4'ten 15+'a kadar** tüm cihazlarda USB tüneli otomatik kurulur ve tuşlarınız birkaç saniye içinde tablet ekranında belirir.

#### Seçenek B: Wi-Fi Yerel Ağ Modu *(Kablosuz)*

1. Bilgisayarınız ve Android cihazınızın **aynı Wi-Fi ağına** bağlı olduğundan emin olun.
2. Android uygulamasını açtığınızda aynı ağdaki OXUS DECK bilgisayarınız otomatik olarak bulunur.
3. Otomatik görünmezse Android uygulamasında **`IP / PIN Gir`** butonuna dokunup PC ekranındaki **Bilgisayar IP Adresi** ve **6 haneli Güvenlik PIN'ini** girin (veya QR kodu kullanın).

---

### 3. OBS Studio ve Sistem Ayarları

<img src="docs/images/obs.jpg" alt="OXUS DECK — OBS Studio ve Sistem Ayarları Ekranı" width="100%" />

#### OBS Studio Bağlantısı (WebSocket v5)

1. Bilgisayarınızda **OBS Studio 28 veya üzeri** sürümü açın.
2. Üst menüden **`Araçlar → WebSocket Sunucusu Ayarları`** penceresini açın ve **"WebSocket sunucusunu etkinleştir"** kutusunu işaretleyin *(varsayılan port: `4455`)*.
3. OBS'deki **Sunucu Şifresi** bilgisini (kullanıyorsanız) OXUS DECK içindeki **OBS & Sistem → OBS WebSocket v5 Bağlantısı** alanına yapıştırın ve **`OBS Bağlan`** butonuna basın.
4. Sağdaki **Sahneler ve Ses Kanalları** bölümüne OBS'deki sahne ve ses kaynaklarınızın tam adını ekleyerek tuşlarınıza birebir atayabilirsiniz.

#### Otomatik Profil Geçişi ve Yedekleme

- **Otomatik Profil Geçişi:** Belirli bir oyun veya program açıldığında (ör. `VALORANT.exe`, `OBS64.exe`, `Premiere.exe`) ilgili OXUS DECK profilinin otomatik aktif olması için kurallar tanımlayabilirsiniz.
- **Yedekleme (`.oxusdeck`):** Sol panelin altındaki **Dışa Aktar / İçe Aktar** butonlarıyla tüm profillerinizi, tuşlarınızı ve özel resimlerinizi tek bir `.oxusdeck` dosyası olarak yedekleyebilir veya başka bir bilgisayara taşıyabilirsiniz.

---

## Sık Sorulan Sorular ve Sorun Giderme

<details>
<summary><strong>USB kablo taktım ama "Cihaz bulunamadı" uyarısı alıyorum</strong></summary>

- Bazı telefon/tablet kabloları yalnızca şarj içindir ve veri aktarımı yapmaz; bilgisayarın cihazı dosya aktarımında veya Aygıt Yöneticisi'nde gördüğünden emin olun.
- Tabletinizde **Ayarlar → Geliştirici Seçenekleri → USB Hata Ayıklama** seçeneğinin açık olduğundan emin olun.
- Kabloyu taktığınızda tablet ekranında çıkan **"Bu bilgisayara her zaman izin ver"** onay kutusunu işaretleyip **Tamam**'a dokunun, ardından bilgisayarda tekrar **`USB Cihazı Tara ve Bağla`** butonuna basın.

</details>

<details>
<summary><strong>Wi-Fi modunda tablet bilgisayarı bulamıyor</strong></summary>

- Windows Güvenlik Duvarı ilk açılışta yerel ağ erişimi izni sorarsa **"Özel ağlar"** seçeneğine izin verin.
- Bilgisayar ve tabletin aynı modem/ağda (ör. ikisinin de `192.168.x.x` aralığında) olduğunu kontrol edin.
- Android uygulamasından **`IP / PIN Gir`** butonuna dokunup PC uygulamasının **Cihaz Bağlantısı** ekranındaki IP adresi ve 6 haneli PIN'i elle girerek doğrudan bağlanabilirsiniz.

</details>

<details>
<summary><strong>Eski Android 4.4 KitKat tabletlerde çalışır mı?</strong></summary>

- Evet! OXUS DECK Android uygulaması sıfır harici kütüphane ile saf Java'da geliştirilmiştir (`minSdk 19`). 1 GB RAM'li eski 7 inç tabletlerde dahi akıcı çalışır, tüm vektör ikonları ve 160×160 özel tuş resimlerini sorunsuz gösterir ve USB kablo modunu tam olarak destekler.

</details>

<details>
<summary><strong>Özel tuş resimleri için boyut ayarlamam gerekiyor mu?</strong></summary>

- Hayır. Bilgisayarınızdan istediğiniz çözünürlükte PNG, JPG veya WebP resmi seçebilirsiniz; OXUS DECK resmi otomatik olarak merkezden kırpar, **160×160 px** boyutuna küçültür ve optimize ederek tablete gönderir.

</details>

---

<div align="center">
  <sub><strong>OXUS DECK</strong> · Windows 10/11 & Android 4.4 → 15+</sub>
</div>
