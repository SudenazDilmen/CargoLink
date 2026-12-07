import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { BildirimService } from '../services/bildirimService.js';
import { hataGonder } from '../utils/httpError.js';

export class BildirimController {

  // GET /api/bildirimler
  static async list(req: GecisliIstek, res: Response) {
    try {
      const bildirimler = await BildirimService.listele(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Bildirimler getirildi.', veri: bildirimler });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PATCH /api/bildirimler/:id/oku
  static async markRead(req: GecisliIstek, res: Response) {
    try {
      await BildirimService.okunduIsaretle(req.params.id as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Bildirim okundu olarak işaretlendi.' });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PATCH /api/bildirimler/hepsini-oku
  static async markAllRead(req: GecisliIstek, res: Response) {
    try {
      await BildirimService.hepsiniOku(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Tüm bildirimler okundu olarak işaretlendi.' });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
