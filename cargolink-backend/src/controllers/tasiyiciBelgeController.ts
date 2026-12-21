import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { TasiyiciBelgeService } from '../services/tasiyiciBelgeService.js';
import { dosyaGonder, baglantiUret } from '../utils/dosyaYanit.js';
import { hataGonder } from '../utils/httpError.js';

export class TasiyiciBelgeController {
  static async liste(req: GecisliIstek, res: Response) {
    try {
      const veri = await TasiyiciBelgeService.liste(req.kullanici!);
      res.status(200).json({ basarili: true, mesaj: 'Belgeler getirildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async yukle(req: GecisliIstek, res: Response) {
    try {
      const veri = await TasiyiciBelgeService.yukle(req.kullanici!, req.body ?? {});
      res.status(201).json({ basarili: true, mesaj: 'Belge yüklendi, inceleme bekliyor.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async dosya(req: GecisliIstek, res: Response) {
    try {
      await dosyaGonder(res, await TasiyiciBelgeService.dosyaGetir(req.params.belgeId as string, req.kullanici!));
    } catch (h) { hataGonder(res, h); }
  }

  // Yetki kontrolünden sonra 60 saniyelik imzalı bağlantı döner
  static async baglanti(req: GecisliIstek, res: Response) {
    try {
      const veri = await baglantiUret(req, await TasiyiciBelgeService.dosyaGetir(req.params.belgeId as string, req.kullanici!));
      res.status(200).json({ basarili: true, mesaj: 'Bağlantı oluşturuldu.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async adminListe(req: GecisliIstek, res: Response) {
    try {
      const veri = await TasiyiciBelgeService.adminListe(req.kullanici!, req.query.durum as string | undefined);
      res.status(200).json({ basarili: true, mesaj: 'Belgeler getirildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
  static async karar(req: GecisliIstek, res: Response) {
    try {
      const veri = await TasiyiciBelgeService.karar(req.params.belgeId as string, req.kullanici!, req.body?.karar, req.body?.aciklama);
      res.status(200).json({ basarili: true, mesaj: 'Karar kaydedildi.', veri });
    } catch (h) { hataGonder(res, h); }
  }
}
