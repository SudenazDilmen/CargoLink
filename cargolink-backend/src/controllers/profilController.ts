import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { ProfilService } from '../services/profilService.js';
import { hataGonder } from '../utils/httpError.js';

export class ProfilController {

  // GET /api/profil
  static async getir(req: GecisliIstek, res: Response) {
    try {
      const veri = await ProfilService.getir(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Profil getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PUT /api/profil
  static async guncelle(req: GecisliIstek, res: Response) {
    try {
      const veri = await ProfilService.guncelle(req.kullanici!.id, req.body ?? {});
      res.status(200).json({ basarili: true, mesaj: 'Profil güncellendi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
