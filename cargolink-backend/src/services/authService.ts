import db from '../config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
export class AuthService {

  static async registerUser(userData: {
    ad: string;
    soyad: string;
    email: string;
    sifre: string;
    rol: any;
    telefon: string;
    arac_tipi?: string;
    kapasite_ton?: number | string;
    plaka?: string;
  }) {
    const { email, sifre, ad, soyad, telefon, rol, arac_tipi, kapasite_ton, plaka } = userData;

    const mevcutKullanici = await db.kullanici.findUnique({
      where: { email: email }
    });
    if (mevcutKullanici) {
      throw new Error('Bu email zaten kullanımda!');
    }

    const mevcutTelefon = await db.kullanici.findUnique({
      where: { telefon: telefon }
    });
    if (mevcutTelefon) {
      throw new Error('Bu telefon numarası zaten kullanımda!');
    }

    const salt = await bcrypt.genSalt(10);
    const hashliSifre = await bcrypt.hash(sifre, salt);

    const yeniKullanici = await db.kullanici.create({
      data: {
        email,
        sifre_hash: hashliSifre,
        ad,
        soyad,
        telefon,
        rol,
        ...(rol === 'tasiyici' ? {
          tasiyici_profil: {
            create: {
              arac_turu: (arac_tipi as any) || 'Tir',
              kapasite_ton: kapasite_ton ? Number(kapasite_ton) : 0,
              plaka: plaka || `34-CL-${Math.floor(1000 + Math.random() * 9000)}`,
              hizmet_belgesi: 'Belge Henüz Yüklenmedi'
            }
          }
        } : {})
      },
      include: {
        tasiyici_profil: true
      }
    });

    const { sifre_hash, ...kullaniciVerisi } = yeniKullanici;
    return kullaniciVerisi;
  }
  static async loginUser(loginData: { email: string; sifre: string }){
    const { email, sifre } = loginData;
    const kullanici = await db.kullanici.findUnique({
      where: { email: email }
    });
    if (!kullanici) {
      throw new Error('Geçersiz email veya şifre!');
    }
    const sifreDogru = await bcrypt.compare(sifre, kullanici.sifre_hash);
    if (!sifreDogru) {
      throw new Error('Geçersiz email veya şifre!');
    }
    const JWT_SECRET = process.env.JWT_SECRET || 'cargolink_gizli_anahtar_2026'; 
    const token = jwt.sign(
      { id: kullanici.id, rol: kullanici.rol },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    const { sifre_hash, ...guvenliKullanici } = kullanici;
    return { kullanici: guvenliKullanici, token };
  }
  }