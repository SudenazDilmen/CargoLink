import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { TeklifBelgeService } from '../services/teklifBelgeService.js';
import { teklifBelgeListesi } from '../config/belgeKurallari.js';
import { hataGonder } from '../utils/httpError.js';

export class TeklifBelgeController {
  // İlan formunda işverene sunulan seçilebilir belge listesi
  static turler(_req: GecisliIstek, res: Response) {
    res.json({ basarili: true, mesaj: 'Belge türleri getirildi.', veri: teklifBelgeListesi() });
  }
  static async liste(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'İstenen belgeler getirildi.', veri: await TeklifBelgeService.liste(req.params.ilanId as string, req.kullanici!.id) }); } catch (h) { hataGonder(res, h); }
  }
  static async yukle(req: GecisliIstek, res: Response) {
    try { res.status(201).json({ basarili: true, mesaj: 'Belge yüklendi.', veri: await TeklifBelgeService.yukle(req.params.ilanId as string, req.kullanici!, req.body ?? {}) }); } catch (h) { hataGonder(res, h); }
  }
}
