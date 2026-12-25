import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { KurumsalService } from '../services/kurumsalService.js';
import { hataGonder } from '../utils/httpError.js';

export class KurumsalController {
  static async ozet(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Özet getirildi.', veri: await KurumsalService.ozet(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async tasimalar(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Taşımalar getirildi.', veri: await KurumsalService.tasimalar(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
}
