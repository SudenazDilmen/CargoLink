import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { DegerlendirmeService } from '../services/degerlendirmeService.js';
import { hataGonder } from '../utils/httpError.js';

export class DegerlendirmeController {

  // POST /api/degerlendirmeler
  static async create(req: GecisliIstek, res: Response) {
    try {
      const { ilan_id, puan, yorum } = req.body;
      if (!ilan_id || puan === undefined) {
        res.status(400).json({ basarili: false, mesaj: 'İlan ve puan zorunludur.' });
        return;
      }
      const kayit = await DegerlendirmeService.olustur(req.kullanici!.id, { ilan_id, puan: Number(puan), yorum });
      res.status(201).json({ basarili: true, mesaj: 'Değerlendirmeniz kaydedildi.', veri: kayit });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/degerlendirmeler/kullanici/:id
  static async listByUser(req: GecisliIstek, res: Response) {
    try {
      const sonuc = await DegerlendirmeService.kullaniciDegerlendirmeleri(req.params.id as string);
      res.status(200).json({ basarili: true, mesaj: 'Değerlendirmeler getirildi.', veri: sonuc });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/degerlendirmeler/ilan/:ilanId/benim
  static async mineForJob(req: GecisliIstek, res: Response) {
    try {
      const kayit = await DegerlendirmeService.benimDegerlendirmem(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Sorgulandı.', veri: kayit });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
