import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { AracService } from '../services/aracService.js';
import { FiloService } from '../services/filoService.js';
import { hataGonder } from '../utils/httpError.js';

export class AracController {
  static async liste(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Araçlar getirildi.', veri: await AracService.liste(req.kullanici!.id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async olustur(req: GecisliIstek, res: Response) {
    try { res.status(201).json({ basarili: true, mesaj: 'Araç eklendi. Belgelerini yükleyip onaylatın.', veri: await AracService.olustur(req.kullanici!.id, req.body ?? {}) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async guncelle(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Araç güncellendi.', veri: await AracService.guncelle(req.kullanici!.id, req.params.id as string, req.body ?? {}) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async ilanAtama(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Atama bilgisi getirildi.', veri: await AracService.ilanAtama(req.kullanici!.id, req.params.ilanId as string) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async ata(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Araç işe atandı.', veri: await AracService.ata(req.kullanici!.id, req.params.ilanId as string, req.body?.arac_id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async filo(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Filo durumu getirildi.', veri: await FiloService.durum(req.kullanici!.id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async surucuAta(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Sürücü ataması güncellendi.', veri: await AracService.surucuAta(req.kullanici!.id, req.params.ilanId as string, req.body?.surucu_id) }); }
    catch (h) { hataGonder(res, h); }
  }
  static async gorevlerim(req: GecisliIstek, res: Response) {
    try { res.status(200).json({ basarili: true, mesaj: 'Görevler getirildi.', veri: await AracService.gorevlerim(req.kullanici!.id) }); }
    catch (h) { hataGonder(res, h); }
  }
}
