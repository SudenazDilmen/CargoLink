import { Response } from 'express';
import { GecisliIstek } from '../middlewares/authMiddleware.js';
import { JobService } from '../services/jobService.js';
import { hataGonder } from '../utils/httpError.js';
import { rotaBilgisi } from '../utils/sehirler.js';
import { tasimaErisimi } from '../services/tasimaYetki.js';
import { sirketRolu } from '../services/teklifTarafi.js';
import { isverenTelefonuGorunurMu } from '../utils/gorunurluk.js';

export class JobController {

  // 1. Yeni ilan oluştur
  static async create(req: GecisliIstek, res: Response) {
    try {
      const isveren_id = req.kullanici?.id;
      if (!isveren_id) {
        res.status(401).json({ basarili: false, mesaj: 'Kullanıcı kimliği doğrulanamadı.' });
        return;
      }

      const {
        baslik, aciklama, cikis_sehri, varis_sehri,
        yuk_turu, tonaj, beklenen_fiyat, yukleme_tarihi,
        teslim_tarihi, acil_mi, esya_ozelligi, istenen_belgeler
      } = req.body;

      // aciklama opsiyoneldir (boş olabilir)
      if (!baslik || !cikis_sehri || !varis_sehri ||
        !yuk_turu || !tonaj || !yukleme_tarihi || !teslim_tarihi) {
        res.status(400).json({ basarili: false, mesaj: 'Zorunlu alanları doldurun.' });
        return;
      }

      const yeniIlan = await JobService.createJob({
        isveren_id, baslik, aciklama: aciklama ?? '', cikis_sehri, varis_sehri,
        yuk_turu, tonaj: Number(tonaj),
        beklenen_fiyat: beklenen_fiyat ? Number(beklenen_fiyat) : undefined,
        yukleme_tarihi, teslim_tarihi, acil_mi, esya_ozelligi, istenen_belgeler
      });

      res.status(201).json({ basarili: true, mesaj: 'İlan oluşturuldu.', veri: yeniIlan });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }

  // 2. Tüm aktif ilanlar
  static async listAll(req: GecisliIstek, res: Response) {
    try {
      const ilanlar = await JobService.getAllActiveJobs();
      res.status(200).json({ basarili: true, mesaj: 'İlanlar getirildi.', veri: ilanlar });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }

  // 3. Tek ilan getir
  // Teklif detayları (fiyat, mesaj, taşıyıcı) yalnızca ilan sahibine döner;
  // diğer kullanıcılar sadece teklif sayısını görür.
  static async getById(req: GecisliIstek, res: Response) {
    try {
      const id = req.params.id as string;
      const ilan = await JobService.getJobById(id);
      if (!ilan) {
        res.status(404).json({ basarili: false, mesaj: 'İlan bulunamadı.' });
        return;
      }

      // Doğrudan istek ilanı herkese açık değildir: yalnızca işveren, hedef şirketin üyeleri ve admin görür
      if (ilan.hedef_sirket_id && req.kullanici?.rol !== 'admin' && req.kullanici?.id !== ilan.isveren_id) {
        const rol = req.kullanici ? await sirketRolu(req.kullanici.id, ilan.hedef_sirket_id) : null;
        if (!rol) { res.status(404).json({ basarili: false, mesaj: 'İlan bulunamadı.' }); return; }
      }

      const sahibiMi = req.kullanici?.id === ilan.isveren_id;
      const { teklifler, ...ilanTam } = ilan;
      const rota = rotaBilgisi(ilan.cikis_sehri, ilan.varis_sehri);

      // İşveren telefonu: ilan sahibi, admin veya kabul edilen taşımaya erişimi olan taraf görür
      const kabul = teklifler.find((t) => t.durum === 'kabul_edildi') || null;
      const erisim = req.kullanici && kabul ? await tasimaErisimi(kabul, req.kullanici.id) : null;
      const telefonGorunur = isverenTelefonuGorunurMu({
        izleyen_id: req.kullanici?.id, izleyen_rol: req.kullanici?.rol, isveren_id: ilan.isveren_id, tasimaErisimiVar: !!erisim
      });
      const ilanDigerAlanlar = telefonGorunur
        ? ilanTam
        : { ...ilanTam, isveren: ilanTam.isveren ? { ...ilanTam.isveren, telefon: undefined } : ilanTam.isveren };
      const veri = sahibiMi
        ? { ...ilanDigerAlanlar, teklifler, teklif_sayisi: teklifler.length, rota }
        : { ...ilanDigerAlanlar, teklifler: [], teklif_sayisi: teklifler.length, rota };

      res.status(200).json({ basarili: true, mesaj: 'İlan getirildi.', veri });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }

  // 4. Benim ilanlarım
  static async listMine(req: GecisliIstek, res: Response) {
    try {
      const isveren_id = req.kullanici?.id;
      if (!isveren_id) {
        res.status(401).json({ basarili: false, mesaj: 'Yetkisiz.' });
        return;
      }
      const ilanlar = await JobService.getMyJobs(isveren_id);
      res.status(200).json({ basarili: true, mesaj: 'İlanlarınız getirildi.', veri: ilanlar });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }

  // 5. İlan sil
  static async deleteJob(req: GecisliIstek, res: Response) {
    try {
      const id = req.params.id as string;
      const isveren_id = req.kullanici?.id;
      if (!isveren_id) {
        res.status(401).json({ basarili: false, mesaj: 'Yetkisiz.' });
        return;
      }
      await JobService.deleteJob(id, isveren_id);
      res.status(200).json({ basarili: true, mesaj: 'İlan silindi.' });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }

  // 6. İşi tamamla
  static async complete(req: GecisliIstek, res: Response) {
    try {
      const ilan = await JobService.completeJob(req.params.id as string, req.kullanici!.id);
      res.status(200).json({ basarili: true, mesaj: 'İş tamamlandı olarak işaretlendi.', veri: ilan });
    } catch (hata: any) {
      hataGonder(res, hata);
    }
  }
}
