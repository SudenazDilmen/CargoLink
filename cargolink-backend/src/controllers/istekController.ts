import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { IstekService } from '../services/istekService.js';
import { hataGonder } from '../utils/httpError.js';

export class IstekController {
  static async gonder(req: GecisliIstek, res: Response) {
    try {
      const veri = await IstekService.gonder(req.kullanici!.id, req.body);
      res.status(201).json({ basarili: true, mesaj: 'İsteğiniz taşıyıcıya gönderildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async gelen(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İstekler getirildi.', veri: await IstekService.gelen(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async gonderilen(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İstekler getirildi.', veri: await IstekService.gonderilen(req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async detay(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İstek getirildi.', veri: await IstekService.detay(req.params.ilanId as string, req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async kabul(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İsteği kabul ettiniz. İşverenin son onayı bekleniyor.', veri: await IstekService.kabul(req.params.id as string, req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async reddet(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İstek reddedildi.', veri: await IstekService.reddet(req.params.id as string, req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
}
