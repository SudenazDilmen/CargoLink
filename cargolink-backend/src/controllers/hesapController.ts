import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { HesapService } from '../services/hesapService.js';
import { hataGonder, HttpError } from '../utils/httpError.js';

export class HesapController {
  static async kendiniKapat(req: GecisliIstek, res: Response) {
    try {
      const sifre = req.body?.sifre;
      if (typeof sifre !== 'string' || !sifre) throw new HttpError(400, 'Şifrenizi girin.');
      await HesapService.kendiHesabiniKapat(req.kullanici!.id, sifre);
      res.status(200).json({ basarili: true, mesaj: 'Hesabınız kapatıldı.' });
    } catch (hata: any) { hataGonder(res, hata); }
  }

  // Yönetici: bir hesabı pasifleştir / yeniden etkinleştir
  static async durumDegistir(req: GecisliIstek, res: Response) {
    try {
      const id = req.params.id as string;
      const aktif = req.body?.aktif;
      if (typeof aktif !== 'boolean') throw new HttpError(400, 'aktif alanı true/false olmalı.');
      if (id === req.kullanici!.id) throw new HttpError(400, 'Kendi hesabınızı bu uçtan değiştiremezsiniz.');
      if (aktif) await HesapService.etkinlestir(id); else await HesapService.kapat(id);
      res.status(200).json({ basarili: true, mesaj: aktif ? 'Hesap etkinleştirildi.' : 'Hesap pasifleştirildi.' });
    } catch (hata: any) { hataGonder(res, hata); }
  }
}
