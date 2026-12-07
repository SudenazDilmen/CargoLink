import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { OdemeService } from '../services/odemeService.js';
import { hataGonder } from '../utils/httpError.js';

export class OdemeController {

  // GET /api/odemeler/ilan/:ilanId
  static async durum(req: GecisliIstek, res: Response) {
    try {
      const veri = await OdemeService.durum(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Ödeme durumu getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // POST /api/odemeler/ilan/:ilanId/emanet
  static async emanteAl(req: GecisliIstek, res: Response) {
    try {
      const veri = await OdemeService.emanteAl(req.params.ilanId as string, req.kullanici!.id);
      res.status(201).json({ basarili: true, mesaj: 'Ödeme emanete alındı.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PATCH /api/odemeler/ilan/:ilanId/serbest-birak
  static async serbestBirak(req: GecisliIstek, res: Response) {
    try {
      const veri = await OdemeService.serbestBirak(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Ödeme serbest bırakıldı.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
