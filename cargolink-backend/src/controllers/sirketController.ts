import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { SirketService } from '../services/sirketService.js';
import { hataGonder } from '../utils/httpError.js';

export class SirketController {
  static async benim(req: GecisliIstek, res: Response) {
    try {
      const veri = await SirketService.benimSirketim(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Şirket bilgileri getirildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async guncelle(req: GecisliIstek, res: Response) {
    try {
      const veri = await SirketService.guncelle(req.kullanici!.id, req.body ?? {});
      res.status(200).json({ basarili: true, mesaj: 'Şirket bilgileri güncellendi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
}
