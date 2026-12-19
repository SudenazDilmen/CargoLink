import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { BelgeService } from '../services/belgeService.js';
import { hataGonder } from '../utils/httpError.js';

export class BelgeController {
  static async liste(req: GecisliIstek, res: Response) {
    try {
      const veri = await BelgeService.kontrolListesi(req.params.ilanId as string, req.kullanici!);
      res.status(200).json({ basarili: true, mesaj: 'Belge listesi getirildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }

  static async yukle(req: GecisliIstek, res: Response) {
    try {
      const veri = await BelgeService.yukle(req.params.ilanId as string, req.kullanici!, req.body ?? {});
      res.status(201).json({ basarili: true, mesaj: 'Belge yüklendi, inceleme bekliyor.', veri });
    } catch (h) { hataGonder(res, h); }
  }

  static async tasimaTuru(req: GecisliIstek, res: Response) {
    try {
      const veri = await BelgeService.tasimaTuruGuncelle(req.params.ilanId as string, req.kullanici!, req.body?.uluslararasi);
      res.status(200).json({ basarili: true, mesaj: 'Taşıma türü güncellendi.', veri });
    } catch (h) { hataGonder(res, h); }
  }

  static async eksikBildir(req: GecisliIstek, res: Response) {
    try {
      const veri = await BelgeService.eksikBildir(req.params.ilanId as string);
      res.status(200).json({ basarili: true, mesaj: 'Eksik belge bildirimleri gönderildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }

  static async dosya(req: GecisliIstek, res: Response) {
    try {
      const { yol, mime, ad } = await BelgeService.dosyaGetir(req.params.belgeId as string, req.kullanici!);
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(ad)}`);
      res.sendFile(yol);
    } catch (h) { hataGonder(res, h); }
  }

  static async adminListe(req: GecisliIstek, res: Response) {
    try {
      const veri = await BelgeService.adminListe(req.kullanici!, req.query.durum as string | undefined);
      res.status(200).json({ basarili: true, mesaj: 'Belgeler getirildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }

  static async karar(req: GecisliIstek, res: Response) {
    try {
      const veri = await BelgeService.karar(req.params.belgeId as string, req.kullanici!, req.body?.karar, req.body?.aciklama);
      res.status(200).json({ basarili: true, mesaj: 'Karar kaydedildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
}
