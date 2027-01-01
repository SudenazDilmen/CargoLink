# CargoLink – Güvenlik Notları (Aşama 7 denetimi)

Bu belge, uygulamada **uygulanan** güvenlik önlemlerini ve **bilinen sınırları** dürüstçe listeler.

## Uygulanan önlemler
- **Kimlik doğrulama:** JWT (HS256, 1 gün), sürüm numaralı (`tv`): şifre/hesap kapatma/“tüm oturumları kapat” sonrası eski tokenlar geçersiz. Gizli anahtar yalnızca ortam değişkeninden okunur; varsayılan değer yoktur.
- **Yetkilendirme (sunucuda):** platform rolü (işveren/taşıyıcı/yönetici) + şirket içi RBAC (`config/izinler.ts`). Her kaynakta sahiplik/üyelik kontrolü; ekran gizleme tek başına güvenlik sayılmaz.
- **Çok kiracılık:** teklif, mesaj, ödeme, iptal ve değerlendirme şirkete bağlıdır; şirketler arası erişim entegrasyon testleriyle doğrulanır.
- **Girdi doğrulama:** zod şemaları (kayıt, giriş, ilan); servis katmanında ek kurallar.
- **Hata sızıntısı:** beklenmeyen hatalar istemciye genel mesajla (500) döner, ayrıntı yalnızca sunucu günlüğüne yazılır; bozuk/devasa gövde JSON hatası verir; bilinmeyen `/api` yolları JSON 404.
- **Oran sınırlama:** giriş, kayıt ve genel API.
- **Başlıklar/CORS:** helmet; CORS yalnızca `CORS_ORIGINS` listesi.
- **Belgeler:** özel depolama (yerel/S3), dosya türü magic-byte ile belirlenir, 5 MB sınırı, erişim kısa ömürlü imzalı bağlantıyla; yetkisiz görüntüleme engellenir.
- **KVKK:** telefon numarası yalnızca yetkili tarafa görünür; ehliyet **numarası** tutulmaz; gerçek TC kimlik numarası test verisinde kullanılmaz.
- **Bağımlılıklar:** `npm audit --omit=dev` her iki projede 0 açık (Aşama 7).
- **Sırlar:** `.env` ve `uploads/` git dışındadır; geçmişte `.env` commit edilmemiştir.

## Simülasyonlar (gerçek değildir)
Emanet ödeme ve iade, belge OCR analizi, e-Devlet/GİB doğrulaması, belge onayı (yönetici elle). Vergi no ve TC için yalnızca biçim + sağlama basamağı kontrol edilir.

## Bilinen sınırlar / canlıya çıkmadan önce
- Oturum jetonu tarayıcıda `localStorage`’da tutulur (XSS durumunda çalınabilir); ileride httpOnly çerez önerilir.
- E-posta/telefon doğrulaması, şifremi unuttum ve KVKK/koşullar onay ekranları henüz yoktur.
- Denetim kaydı (kim neyi ne zaman yaptı) tablosu yoktur.
- Kullanılmayan eski modeller (`Favori`, `SistemAyarlari`, `TasimaBelgesi`) şemada durur; veri kaybı riski nedeniyle yedekli doğrulamadan sonra kaldırılmalıdır.
- Depo S3 için gerçek özel kova ve anahtarlar kurulumda tanımlanmalıdır.
- Canlıda: HTTPS, `NODE_ENV=production`, `TRUST_PROXY`, veritabanı yedekleme ve yönetici hesabının `npm run admin:olustur` ile açılması.

## Sade kurumsal model (Aşama 8)
- Davet kodu sistemi kaldırıldı; kayıtta işveren, kurumsal taşıyıcı ve bireysel taşıyıcı seçilir.
- Sürücü kavramı yoktur: sürücü hesabı, sürücü kaydı ve sürücü kişisel verisi tutulmaz. Kurumsal işte iletişim şirket yetkilisi üzerinden yürür; iş onaylandıktan sonra işverene şirket unvanı, yetkili adı ve iletişim bilgisi gösterilir.
- İşe özel belgeler (CMR, nakliyat sigortası, ADR, taşıma sözleşmesi) işveren ilan açarken seçilir, taşıyıcı teklif verirken yükler; dosyaya yalnızca yükleyen şirket, ilanın sahibi (teklife bağlandıktan sonra) ve yönetici erişir.
- Kurumsal belge seti: şirket sahibinden K1 yetki belgesi ve (uygulanabilirse) ODY4 belgesi, vergi levhası, ticaret sicil; her araç için ruhsat, trafik sigortası, muayene ve taşıt kartı. Ehliyet/SRC/psikoteknik yalnızca bireysel taşıyıcıdan istenir (işi kendisi yürütür).

## Doğrudan iş isteği modeli (Aşama 10)
- Herkese açık ilan yayınlama/listeleme yoktur (`POST/GET /api/jobs`, taşıyıcının kendiliğinden teklif vermesi kaldırıldı). İşveren taşıyıcı listesinden bir şirkete `POST /api/istekler` ile istek gönderir.
- İstek altyapıda bir `Ilan` (yalnızca `hedef_sirket_id` şirketine açık) + `Teklif` kaydıdır. `GET /api/jobs/:id` bu ilanı yalnızca işverene, hedef şirketin üyelerine ve admine gösterir; diğerlerine 404 döner.
- Akış ve yetki sunucuda denetlenir: taşıyıcı tarafı `teklif.ver` iznine sahip üyeler (sahip/yönetici/operasyon) kabul/red yapar; istenen işe özel belgeler yüklenmeden kabul edilemez; işveren son onayı (`tasiyici_onayladi` → `kabul_edildi`) taşıyıcı kabulünden önce verilemez; bireysel taşıyıcıda devam eden iş varken yeni istek kabul edilemez.
- Taşıyıcı arama kartlarında telefon/e-posta yoktur; bireysel taşıyıcıda soyad kısaltılır. Araç arıza bilgisi taşıyıcının beyanıdır (doğrulanmaz).

## Taşıyıcı profili ve inceleme (Aşama 11)
- `GET /api/tasiyici-profil/:sirketId` yalnızca işveren/admin içindir; telefon, e-posta, adres, ücret ve müşteri adı dönmez, plaka kısmen gizlenir. Geçmiş işler yalnızca tamamlanmış işlerin güzergâh/yük türü/tonaj/teslim tarihidir.
- Araç fotoğrafları (JPG/PNG, ≤5 MB, araç başına 5; tür dosyanın ilk baytlarından anlaşılır) özel depoda tutulur ve 60 sn ömürlü imzalı bağlantıyla açılır. Yükleme/silme `arac.yonet` iznini ve aracın kendi şirketini ister.
- Yük türleri ve "hakkında" metni taşıyıcının beyanıdır (doğrulanmaz). Arıza bilgisi de beyandır.
- İş isteğinde işverenden belge seçimi kaldırıldı; taşıyıcı belgeleri kayıt sonrası 2. adımda (Belge Merkezi) yüklenir.
