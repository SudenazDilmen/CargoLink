import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { TakipService } from '../services/takipService.js';
import { hataGonder } from '../utils/httpError.js';

export class TakipController {

  // GET /api/takip/ilan/:ilanId
  static async durum(req: GecisliIstek, res: Response) {
    try {
      const veri = await TakipService.durum(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Takip bilgisi getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // POST /api/takip/ilan/:ilanId/konum   body: { enlem, boylam }
  static async konumGonder(req: GecisliIstek, res: Response) {
    try {
      const veri = await TakipService.konumGonder(
        req.params.ilanId as string, req.kullanici!.id, req.body?.enlem, req.body?.boylam
      );
      res.status(200).json({ basarili: true, mesaj: 'Konum güncellendi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // POST /api/takip/ilan/:ilanId/asama  → bir sonraki taşıma aşamasına geç
  static async asamaIlerlet(req: GecisliIstek, res: Response) {
    try {
      const veri = await TakipService.asamaIlerlet(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Taşıma aşaması güncellendi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/takip/ilan/:ilanId/gecmis
  static async gecmis(req: GecisliIstek, res: Response) {
    try {
      const veri = await TakipService.gecmis(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Taşıma geçmişi getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
