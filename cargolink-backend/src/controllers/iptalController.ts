import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { IptalService } from '../services/iptalService.js';
import { hataGonder } from '../utils/httpError.js';

export class IptalController {
  static async durum(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İptal durumu getirildi.', veri: await IptalService.durum(req.params.ilanId as string, req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async iptalEt(req: GecisliIstek, res: Response) {
    try {
      const veri = await IptalService.iptalEt(req.params.ilanId as string, req.kullanici!.id, req.body ?? {});
      res.status(veri.sonuc === 'iptal_edildi' ? 200 : 201).json({ basarili: true, mesaj: veri.sonuc === 'iptal_edildi' ? 'İş iptal edildi.' : 'İptal talebi karşı tarafa iletildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async yanitla(req: GecisliIstek, res: Response) {
    try {
      const veri = await IptalService.yanitla(req.params.talepId as string, req.kullanici!.id, req.body ?? {});
      res.json({ basarili: true, mesaj: veri.sonuc === 'iptal_edildi' ? 'İş iptal edildi.' : 'Talep reddedildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async geriCek(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Talep geri çekildi.', veri: await IptalService.geriCek(req.params.talepId as string, req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
}
