import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { SirketService } from '../services/sirketService.js';
import { hataGonder } from '../utils/httpError.js';

import { EkipService } from '../services/ekipService.js';

export class SirketController {
  static async uyeliklerim(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Üyelikler getirildi.', veri: await SirketService.uyelikleri(req.kullanici!.id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async aktifSec(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Aktif şirket değiştirildi.', veri: await SirketService.aktifSec(req.kullanici!.id, req.body?.sirket_id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async katil(req: GecisliIstek, res: Response) {
    try { res.status(201).json({ basarili: true, mesaj: 'Şirkete katıldınız.', veri: await EkipService.katil(req.kullanici!.id, req.body?.davet_kodu) }); }
    catch (h) { hataGonder(res, h); }
  }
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
