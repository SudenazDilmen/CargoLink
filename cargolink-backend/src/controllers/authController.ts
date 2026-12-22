import { Request, Response } from 'express';
import { hataGonder } from '../utils/httpError.js';
import { AuthService } from '../services/authService.js';
import { GecisliIstek } from '../middlewares/authMiddleware.js';

export class AutoController {
  // 1. KAYIT
  static async register(req: Request, res: Response) {
    try {
      const {ad, soyad, email, sifre, telefon, rol, arac_tipi, kapasite_ton, plaka, hesap_turu, sirket} = req.body;

      if(!ad || !soyad || !email || !sifre || !telefon || !rol) {
        res.status(400).json({
          basarili:false,
          mesaj:'Lütfen tüm zorunlu alanları doldurun'
        });
        return;
      }
      const yeniKullanici = req.body.davet_kodu
        ? await AuthService.registerWithInvite({ ad, soyad, email, sifre, telefon, davet_kodu: req.body.davet_kodu })
        : await AuthService.registerUser({
        ad,
        soyad,  
        email,
        sifre,
        telefon,
        rol,
        arac_tipi,
        kapasite_ton,
        plaka,
        hesap_turu,
        sirket
      });
      
      res.status(201).json({
        basarili:true,
        mesaj:'Kullanıcı başarıyla kaydedildi',
        veri:yeniKullanici
      });
    }catch(hata:any){
      hataGonder(res, hata);
    }
  }
// 2. GİRİŞ
  static async login(req: Request, res: Response) {
    try {
      const { email, sifre } = req.body;

      if (!email || !sifre) {
        res.status(400).json({
          basarili: false,
          mesaj: 'Lütfen email ve şifre alanlarını doldurun'
        });
        return;
      }

      const sonuc = await AuthService.loginUser({ email, sifre });

      res.status(200).json({
        basarili: true,
        mesaj: 'Giriş başarılı.',
        veri: sonuc
      });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }

  // 3. TÜM OTURUMLARI KAPAT
  static async oturumlariKapat(req: GecisliIstek, res: Response) {
    try {
      await AuthService.oturumlariKapat(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Tüm cihazlardaki oturumlar kapatıldı.' });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }
}
