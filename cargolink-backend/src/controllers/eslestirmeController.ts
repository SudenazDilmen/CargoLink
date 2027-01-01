import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { EslestirmeService } from '../services/eslestirmeService.js';
import { TasiyiciAramaService } from '../services/tasiyiciAramaService.js';
import { hataGonder } from '../utils/httpError.js';

export class EslestirmeController {

  // GET /api/eslestirme/tasiyicilar?cikis=&varis=&tarih=&tonaj=&yaricap=&onayli=
  static async tasiyiciAra(req: GecisliIstek, res: Response) {
    try {
      const veri = await TasiyiciAramaService.ara(req.query);
      res.status(200).json({ basarili: true, mesaj: 'Taşıyıcılar getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/eslestirme/ilan/:ilanId/tasiyicilar
  static async tasiyicilar(req: GecisliIstek, res: Response) {
    try {
      const veri = await EslestirmeService.ilanIcinTasiyicilar(req.params.ilanId as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Önerilen taşıyıcılar getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // POST /api/eslestirme/ilan/:ilanId/davet/:tasiyiciId
  static async davet(req: GecisliIstek, res: Response) {
    try {
      await EslestirmeService.davetEt(
        req.params.ilanId as string,
        req.params.tasiyiciId as string,
        req.kullanici!.id
      );
      res.status(201).json({ basarili: true, mesaj: 'Davet gönderildi.' });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/eslestirme/bana-uygun-ilanlar
  static async banaUygunIlanlar(req: GecisliIstek, res: Response) {
    try {
      const veri = await EslestirmeService.banaUygunIlanlar(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Size uygun ilanlar getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // GET /api/eslestirme/konum
  static async konumGetir(req: GecisliIstek, res: Response) {
    try {
      const veri = await EslestirmeService.benimKonumum(req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'Konum getirildi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }

  // POST /api/eslestirme/konum   { sehir: "Ankara" }
  static async konumGuncelle(req: GecisliIstek, res: Response) {
    try {
      const { sehir } = req.body;
      if (!sehir) {
        res.status(400).json({ basarili: false, mesaj: 'Şehir zorunludur.' });
        return;
      }
      const veri = await EslestirmeService.konumGuncelle(req.kullanici!.id, String(sehir));
      res.status(200).json({ basarili: true, mesaj: 'Konumunuz güncellendi.', veri });
    } catch (hata) {
      hataGonder(res, hata);
    }
  }
}
