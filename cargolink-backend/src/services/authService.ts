import db from '../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';
import { SirketService } from './sirketService.js';
import { HttpError } from '../utils/httpError.js';
import { vergiNoGecerliMi } from '../utils/dogrulama.js';

// Kayıtla açılabilen platform rolleri. "admin" kayıt ekranından açılamaz (npm run admin:olustur ile oluşturulur).
export const KAYITLA_ACILABILIR_ROLLER = ['isveren', 'tasiyici'] as const;
const ARAC_TURLERI = ['Tir', 'Kamyonet', 'Kamyon', 'Frigorifik_Tir', 'Tenteli_Tir', 'Tanker', 'Lowbed'];

export class AuthService {

  static async registerUser(userData: {
    ad: string;
    soyad: string;
    email: string;
    sifre: string;
    rol: any;
    telefon: string;
    hesap_turu?: string;            // taşıyıcı için: 'bireysel' | 'kurumsal'
    arac_tipi?: string;
    kapasite_ton?: number | string;
    plaka?: string;
    sirket?: { unvan?: string; vergi_no?: string; vergi_dairesi?: string; adres?: string; yetki_belge_no?: string };
  }) {
    const { email, sifre, ad, soyad, telefon, rol, arac_tipi, kapasite_ton, plaka } = userData;

    if (!KAYITLA_ACILABILIR_ROLLER.includes(rol)) {
      throw new HttpError(400, 'Geçersiz hesap türü.');
    }
    if (typeof sifre !== 'string' || sifre.length < 6) {
      throw new HttpError(400, 'Şifre en az 6 karakter olmalı.');
    }

    const mevcutKullanici = await db.kullanici.findUnique({ where: { email } });
    if (mevcutKullanici) throw new HttpError(400, 'Bu email zaten kullanımda!');

    const mevcutTelefon = await db.kullanici.findUnique({ where: { telefon } });
    if (mevcutTelefon) throw new HttpError(400, 'Bu telefon numarası zaten kullanımda!');

    // Taşıyıcı: bireysel (tek kişilik şirket) ya da kurumsal
    const sirketTuru: 'bireysel' | 'kurumsal' = userData.hesap_turu === 'kurumsal' ? 'kurumsal' : 'bireysel';
    let sirketVerisi: { unvan: string; vergi_no: string | null; vergi_dairesi: string | null; adres: string | null; yetki_belge_no: string | null } | null = null;
    let aracPlaka = '';
    let aracTuru = 'Tir';

    if (rol === 'tasiyici') {
      aracTuru = arac_tipi && ARAC_TURLERI.includes(arac_tipi) ? arac_tipi : 'Tir';
      aracPlaka = (plaka || '').trim().toUpperCase() || `34-CL-${Math.floor(1000 + Math.random() * 9000)}`;

      const plakaVar = await db.tasiyiciProfil.findUnique({ where: { plaka: aracPlaka } })
        ?? await db.arac.findUnique({ where: { plaka: aracPlaka } });
      if (plakaVar) throw new HttpError(400, 'Bu plaka zaten kayıtlı.');

      if (sirketTuru === 'kurumsal') {
        const s = userData.sirket ?? {};
        const unvan = (s.unvan || '').trim();
        const vkn = (s.vergi_no || '').trim();
        if (unvan.length < 2) throw new HttpError(400, 'Şirket unvanı zorunludur.');
        if (!vergiNoGecerliMi(vkn)) throw new HttpError(400, 'Geçersiz vergi numarası (10 hane ve sağlama basamağı kontrol edilir).');
        if (!(s.vergi_dairesi || '').trim()) throw new HttpError(400, 'Vergi dairesi zorunludur.');
        const vknVar = await db.sirket.findUnique({ where: { vergi_no: vkn } });
        if (vknVar) throw new HttpError(400, 'Bu vergi numarası başka bir şirkete kayıtlı.');
        sirketVerisi = {
          unvan: unvan.slice(0, 200), vergi_no: vkn, vergi_dairesi: s.vergi_dairesi!.trim().slice(0, 100),
          adres: (s.adres || '').trim().slice(0, 500) || null, yetki_belge_no: (s.yetki_belge_no || '').trim().slice(0, 50) || null
        };
      } else {
        sirketVerisi = { unvan: `${ad} ${soyad}`.trim(), vergi_no: null, vergi_dairesi: null, adres: null, yetki_belge_no: null };
      }
    }

    const salt = await bcrypt.genSalt(10);
    const hashliSifre = await bcrypt.hash(sifre, salt);
    const kapasite = kapasite_ton ? Number(kapasite_ton) : 0;

    const yeniKullanici = await db.kullanici.create({
      data: {
        email, sifre_hash: hashliSifre, ad, soyad, telefon, rol,
        ...(rol === 'tasiyici' && sirketVerisi ? {
          tasiyici_profil: {
            create: {
              arac_turu: aracTuru as any,
              kapasite_ton: kapasite,
              plaka: aracPlaka,
              hizmet_belgesi: 'Belge Henüz Yüklenmedi'
            }
          },
          // Tek işlemde: şirket + sahip üyeliği + ilk araç (yarım kayıt kalmaz)
          sirket_uyelikleri: {
            create: {
              rol: 'sahip',
              sirket: {
                create: {
                  tur: sirketTuru,
                  ...sirketVerisi,
                  araclar: { create: { plaka: aracPlaka, arac_turu: aracTuru as any, kapasite_ton: kapasite } }
                }
              }
            }
          }
        } : {})
      },
      include: { tasiyici_profil: true }
    });

    const { sifre_hash, ...kullaniciVerisi } = yeniKullanici;
    return kullaniciVerisi;
  }

  // Davet koduyla şirkete çalışan olarak katılma (şirket/araç/profil açılmaz; yalnızca üyelik)
  static async registerWithInvite(d: { ad: string; soyad: string; email: string; sifre: string; telefon: string; davet_kodu: string }) {
    if (typeof d.sifre !== 'string' || d.sifre.length < 6) throw new HttpError(400, 'Şifre en az 6 karakter olmalı.');
    const kod = String(d.davet_kodu || '').trim().toUpperCase();
    const davet = await db.sirketDavet.findUnique({ where: { kod } });
    if (!davet || davet.iptal || davet.kullanan_id || davet.son_kullanma <= new Date()) throw new HttpError(400, 'Davet kodu geçersiz veya süresi dolmuş.');

    if (await db.kullanici.findUnique({ where: { email: d.email } })) throw new HttpError(400, 'Bu email zaten kullanımda!');
    if (await db.kullanici.findUnique({ where: { telefon: d.telefon } })) throw new HttpError(400, 'Bu telefon numarası zaten kullanımda!');

    const hash = await bcrypt.hash(d.sifre, await bcrypt.genSalt(10));
    const kullanici = await db.$transaction(async (tx) => {
      // Aynı kod iki kişi tarafından kullanılamasın
      const alindi = await tx.sirketDavet.updateMany({
        where: { id: davet.id, kullanan_id: null, iptal: false },
        data: { kullanim_tarihi: new Date(), kullanan_id: 'bekliyor' }
      });
      if (alindi.count !== 1) throw new HttpError(400, 'Davet kodu geçersiz veya süresi dolmuş.');
      const k = await tx.kullanici.create({
        data: {
          email: d.email, sifre_hash: hash, ad: d.ad, soyad: d.soyad, telefon: d.telefon, rol: 'tasiyici',
          sirket_uyelikleri: { create: { sirket_id: davet.sirket_id, rol: davet.rol } }
        }
      });
      await tx.sirketDavet.update({ where: { id: davet.id }, data: { kullanan_id: k.id } });
      return k;
    });
    const { sifre_hash, ...guvenli } = kullanici;
    return guvenli;
  }

  static async loginUser(loginData: { email: string; sifre: string }) {
    const { email, sifre } = loginData;
    const kullanici = await db.kullanici.findUnique({ where: { email } });
    if (!kullanici) throw new HttpError(401, 'Geçersiz email veya şifre!');

    const sifreDogru = await bcrypt.compare(sifre, kullanici.sifre_hash);
    if (!sifreDogru) throw new HttpError(401, 'Geçersiz email veya şifre!');

    if (!kullanici.aktif) throw new HttpError(403, 'Hesabınız pasif durumda. Destek ile iletişime geçin.');

    const token = jwt.sign({ id: kullanici.id, rol: kullanici.rol, tv: kullanici.token_surumu }, JWT_SECRET, { expiresIn: '1d', algorithm: 'HS256' });
    await db.kullanici.update({ where: { id: kullanici.id }, data: { son_giris_tarihi: new Date() } });

    const uyelik = kullanici.rol === 'tasiyici' ? await SirketService.uyelikBul(kullanici.id) : null;
    const { sifre_hash, token_surumu, ...guvenliKullanici } = kullanici;
    return {
      kullanici: {
        ...guvenliKullanici,
        hesap_turu: SirketService.hesapTuru(kullanici.rol, uyelik),
        sirket: uyelik ? { id: uyelik.sirket_id, tur: uyelik.sirket_tur, unvan: uyelik.unvan, rol: uyelik.sirket_rolu, onaylandi: uyelik.onaylandi } : null
      },
      token
    };
  }

  // Tüm cihazlardaki oturumları kapatır: token sürümü artar, eski token'lar geçersiz olur
  static async oturumlariKapat(kullanici_id: string) {
    await db.kullanici.update({ where: { id: kullanici_id }, data: { token_surumu: { increment: 1 } } });
  }
}
