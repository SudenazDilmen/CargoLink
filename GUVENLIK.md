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
