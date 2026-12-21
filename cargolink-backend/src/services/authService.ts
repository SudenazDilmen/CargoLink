import db from '../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';
import { SirketService } from './sirketService.js';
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
      throw new Error('Geçersiz hesap türü.');
    }
    if (typeof sifre !== 'string' || sifre.length < 6) {
      throw new Error('Şifre en az 6 karakter olmalı.');
    }

    const mevcutKullanici = await db.kullanici.findUnique({ where: { email } });
    if (mevcutKullanici) throw new Error('Bu email zaten kullanımda!');

    const mevcutTelefon = await db.kullanici.findUnique({ where: { telefon } });
    if (mevcutTelefon) throw new Error('Bu telefon numarası zaten kullanımda!');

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
      if (plakaVar) throw new Error('Bu plaka zaten kayıtlı.');

      if (sirketTuru === 'kurumsal') {
        const s = userData.sirket ?? {};
        const unvan = (s.unvan || '').trim();
        const vkn = (s.vergi_no || '').trim();
        if (unvan.length < 2) throw new Error('Şirket unvanı zorunludur.');
        if (!vergiNoGecerliMi(vkn)) throw new Error('Geçersiz vergi numarası (10 hane ve sağlama basamağı kontrol edilir).');
        if (!(s.vergi_dairesi || '').trim()) throw new Error('Vergi dairesi zorunludur.');
        const vknVar = await db.sirket.findUnique({ where: { vergi_no: vkn } });
        if (vknVar) throw new Error('Bu vergi numarası başka bir şirkete kayıtlı.');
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

  static async loginUser(loginData: { email: string; sifre: string }) {
    const { email, sifre } = loginData;
    const kullanici = await db.kullanici.findUnique({ where: { email } });
    if (!kullanici) throw new Error('Geçersiz email veya şifre!');

    const sifreDogru = await bcrypt.compare(sifre, kullanici.sifre_hash);
    if (!sifreDogru) throw new Error('Geçersiz email veya şifre!');

    const token = jwt.sign({ id: kullanici.id, rol: kullanici.rol }, JWT_SECRET, { expiresIn: '1d' });

    const uyelik = kullanici.rol === 'tasiyici' ? await SirketService.uyelikBul(kullanici.id) : null;
    const { sifre_hash, ...guvenliKullanici } = kullanici;
    return {
      kullanici: {
        ...guvenliKullanici,
        hesap_turu: SirketService.hesapTuru(kullanici.rol, uyelik),
        sirket: uyelik ? { id: uyelik.sirket_id, tur: uyelik.sirket_tur, unvan: uyelik.unvan, rol: uyelik.sirket_rolu, onaylandi: uyelik.onaylandi } : null
      },
      token
    };
  }
}
