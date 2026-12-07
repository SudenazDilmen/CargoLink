import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { MesajService } from '../services/mesajService.js';
import { hataGonder } from '../utils/httpError.js';

const metin = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

export class MesajController {

  // GET /api/mesajlar/ilan/:ilanId/konusmalar   (ilan sahibi)
  static async konusmalar(req: GecisliIstek, res: Response) {
    try {
      const veri = await MesajService.konusmalar(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Konuşmalar getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/mesajlar/ilan/:ilanId?karsi=<taşıyıcıId>   (karsi yalnızca işveren için gerekli)
  static async liste(req: GecisliIstek, res: Response) {
    try {
      const veri = await MesajService.mesajlar(
        req.params.ilanId as string, req.kullanici!.id, metin(req.query.karsi)
      );
      res.status(200).json({ basarili: true, mesaj: 'Mesajlar getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // POST /api/mesajlar/ilan/:ilanId   body: { mesaj_metni, alici_id? }
  static async gonder(req: GecisliIstek, res: Response) {
    try {
      const veri = await MesajService.gonder(
        req.params.ilanId as string, req.kullanici!.id, req.body?.mesaj_metni, metin(req.body?.alici_id)
      );
      res.status(201).json({ basarili: true, mesaj: 'Mesaj gönderildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
