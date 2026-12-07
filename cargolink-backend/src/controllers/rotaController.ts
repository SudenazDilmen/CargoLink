import { Request, Response } from 'express';
import { SEHIRLER, rotaBilgisi } from '../utils/sehirler.js';

export class RotaController {

  // GET /api/rota/sehirler
  static sehirler(_req: Request, res: Response) {
    res.status(200).json({
      basarili: true,
      mesaj: 'Şehirler getirildi.',
      veri: SEHIRLER.map((s) => s.ad)
    });
  }

  // GET /api/rota/mesafe?cikis=İstanbul&varis=Ankara
  static mesafe(req: Request, res: Response) {
    const cikis = String(req.query.cikis ?? '');
    const varis = String(req.query.varis ?? '');

    if (!cikis || !varis) {
      res.status(400).json({ basarili: false, mesaj: 'cikis ve varis parametreleri zorunludur.' });
      return;
    }

    const rota = rotaBilgisi(cikis, varis);
    if (!rota) {
      res.status(404).json({ basarili: false, mesaj: 'Şehirlerden biri tanınamadı.' });
      return;
    }

    res.status(200).json({
      basarili: true,
      mesaj: 'Mesafe hesaplandı (yaklaşık karayolu mesafesi).',
      veri: rota
    });
  }
}
