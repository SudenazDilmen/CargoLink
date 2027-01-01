import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { TasiyiciIncelemeService } from '../services/tasiyiciIncelemeService.js';
import { AracFotoService } from '../services/aracFotoService.js';
import { baglantiUret } from '../utils/dosyaYanit.js';
import { hataGonder } from '../utils/httpError.js';

export class TasiyiciIncelemeController {
  static async incele(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Taşıyıcı bilgileri getirildi.', veri: await TasiyiciIncelemeService.incele(req.params.sirketId as string) }); } catch (h) { hataGonder(res, h); }
  }
  static async fotoBaglanti(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Bağlantı üretildi.', veri: await baglantiUret(req, await AracFotoService.dosyaGetir(req.params.fotoId as string, req.kullanici!)) }); } catch (h) { hataGonder(res, h); }
  }
  static async fotoYukle(req: GecisliIstek, res: Response) {
    try { res.status(201).json({ basarili: true, mesaj: 'Fotoğraf yüklendi.', veri: await AracFotoService.yukle(req.kullanici!.id, req.params.id as string, req.body ?? {}) }); } catch (h) { hataGonder(res, h); }
  }
  static async fotoSil(req: GecisliIstek, res: Response) {
    try { res.json({ basarili: true, mesaj: 'Fotoğraf silindi.', veri: await AracFotoService.sil(req.kullanici!.id, req.params.id as string, req.params.fotoId as string) }); } catch (h) { hataGonder(res, h); }
  }
}
