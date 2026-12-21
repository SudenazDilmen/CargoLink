import { Request, Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { EkipService } from '../services/ekipService.js';
import { hataGonder } from '../utils/httpError.js';

export class EkipController {
  static async davetOlustur(req: GecisliIstek, res: Response) {
    try { res.status(201).json({ basarili: true, mesaj: 'Davet kodu oluşturuldu.', veri: await EkipService.davetOlustur(req.kullanici!.id, req.body?.rol) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async davetListe(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Davetler getirildi.', veri: await EkipService.davetListe(req.kullanici!.id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async davetIptal(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Davet iptal edildi.', veri: await EkipService.davetIptal(req.kullanici!.id, req.params.id as string) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async uyeGuncelle(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Üye güncellendi.', veri: await EkipService.uyeGuncelle(req.kullanici!.id, req.params.id as string, req.body ?? {}) }); }
    catch (h) { hataGonder(res, h); }
  }
  // Herkese açık: kayıt ekranında davet kodunu doğrular
  static async davetOnizleme(req: Request, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Davet geçerli.', veri: await EkipService.davetOnizleme(req.params.kod as string) }); }
    catch (h) { hataGonder(res, h); }
  }
}
