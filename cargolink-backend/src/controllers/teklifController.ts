import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { TeklifService } from '../services/teklifService.js';
import { hataGonder } from '../utils/httpError.js';

export class TeklifController {

  // POST /api/teklifler
  static async create(req: GecisliIstek, res: Response) {
    try {
      const { ilan_id, teklif_fiyat, tahmini_sure, mesaj } = req.body;
      if (!ilan_id || teklif_fiyat === undefined || teklif_fiyat === '') {
        res.status(400).json({ basarili: false, mesaj: 'İlan ve teklif fiyatı zorunludur.' });
        return;
      }
      const teklif = await TeklifService.teklifVer(req.kullanici!.id, {
        ilan_id, teklif_fiyat: Number(teklif_fiyat), tahmini_sure, mesaj
      });
      res.status(201).json({ basarili: true, mesaj: 'Teklifiniz gönderildi.', veri: teklif });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PUT /api/teklifler/:id
  static async update(req: GecisliIstek, res: Response) {
    try {
      const { teklif_fiyat, tahmini_sure, mesaj } = req.body;
      const teklif = await TeklifService.teklifGuncelle(req.params.id as string, req.kullanici!.id, {
        teklif_fiyat: teklif_fiyat !== undefined && teklif_fiyat !== '' ? Number(teklif_fiyat) : undefined,
        tahmini_sure, mesaj
      });
      res.status(200).json({ basarili: true, mesaj: 'Teklif güncellendi.', veri: teklif });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/teklifler/ilan/:ilanId
  static async listByJob(req: GecisliIstek, res: Response) {
    try {
      const teklifler = await TeklifService.ilanTeklifleri(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Teklifler getirildi.', veri: teklifler });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/teklifler/benim
  static async listMine(req: GecisliIstek, res: Response) {
    try {
      const teklifler = await TeklifService.benimTekliflerim(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Teklifleriniz getirildi.', veri: teklifler });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PATCH /api/teklifler/:id/kabul
  static async accept(req: GecisliIstek, res: Response) {
    try {
      const teklif = await TeklifService.kabulEt(req.params.id as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Teklif kabul edildi.', veri: teklif });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // PATCH /api/teklifler/:id/red
  static async reject(req: GecisliIstek, res: Response) {
    try {
      const teklif = await TeklifService.reddet(req.params.id as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Teklif reddedildi.', veri: teklif });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
