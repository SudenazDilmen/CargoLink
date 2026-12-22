import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { KurumsalService } from '../services/kurumsalService.js';
import { hataGonder } from '../utils/httpError.js';

export class KurumsalController {
  static async ozet(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Özet getirildi.', veri: await KurumsalService.ozet(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async suruculer(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Sürücüler getirildi.', veri: await KurumsalService.suruculer(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async surucuGuncelle(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Sürücü bilgileri güncellendi.', veri: await KurumsalService.surucuGuncelle(req.kullanici!.id, req.params.id as string, req.body ?? {}) }); } catch (h) { hataGonder(res, h); }
  }
  static async tasimalar(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Taşımalar getirildi.', veri: await KurumsalService.tasimalar(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
}
