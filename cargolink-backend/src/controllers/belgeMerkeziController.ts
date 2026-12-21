import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { BelgeMerkezi } from '../services/belgeMerkezi.js';
import { sureKontrolu } from '../services/belgeSureService.js';
import { hataGonder, HttpError } from '../utils/httpError.js';

const ok = (res: Response, veri: unknown, mesaj = 'Tamam.') => res.status(200).json({ basarili: true, mesaj, veri });

export class BelgeMerkeziController {
  static async liste(req: GecisliIstek, res: Response) {
    try { ok(res, await BelgeMerkezi.liste(req.kullanici!, req.query as any)); } catch (h) { hataGonder(res, h); }
  }
  static async gecmis(req: GecisliIstek, res: Response) {
    try { ok(res, await BelgeMerkezi.gecmis(req.kullanici!, req.params.belgeId as string)); } catch (h) { hataGonder(res, h); }
  }
  static async karsilastir(req: GecisliIstek, res: Response) {
    try {
      const { a, b } = req.query as Record<string, string>;
      if (!a || !b) throw new HttpError(400, 'Karşılaştırılacak iki sürüm (a, b) gerekli.');
      ok(res, await BelgeMerkezi.karsilastir(req.kullanici!, a, b));
    } catch (h) { hataGonder(res, h); }
  }
  static async sorumluAta(req: GecisliIstek, res: Response) {
    try {
      const s = req.body?.sorumlu_id;
      if (s !== null && typeof s !== 'string') throw new HttpError(400, 'sorumlu_id metin ya da null olmalı.');
      ok(res, await BelgeMerkezi.sorumluAta(req.kullanici!, req.params.belgeId as string, s), 'Sorumlu güncellendi.');
    } catch (h) { hataGonder(res, h); }
  }
  // Yalnızca platform yöneticisi elle tetikleyebilir
  static async sureKontrol(_req: GecisliIstek, res: Response) {
    try { ok(res, await sureKontrolu(), 'Süre kontrolü çalıştırıldı.'); } catch (h) { hataGonder(res, h); }
  }
}
