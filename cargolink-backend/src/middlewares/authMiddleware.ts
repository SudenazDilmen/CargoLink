import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';
import { izinVarMi, Izin } from '../config/izinler.js';
import { SirketService } from '../services/sirketService.js';
import db from '../config/db.js';
import { tokenKarari } from '../utils/tokenKurali.js';


export interface GecisliIstek extends Request {
  kullanici?: {
    id: string;
    rol: string;
    sirket_id?: string;
    sirket_rolu?: string;
  };
}

export class AuthMiddleware {
  static async tokenDogrula(req: GecisliIstek, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ basarili: false, mesaj: 'Yetkilendirme başarısız. Token bulunamadı!' });
      return;
    }

    let cozulen: { id: string; rol: string; tv?: number };
    try {
      cozulen = jwt.verify(authHeader.split(' ')[1], JWT_SECRET, { algorithms: ['HS256'] }) as { id: string; rol: string; tv?: number };
    } catch {
      // 401: frontend'deki axios interceptor bu durumda oturumu kapatıp giriş sayfasına yönlendirir
      res.status(401).json({ basarili: false, mesaj: 'Geçersiz veya süresi dolmuş token!' });
      return;
    }

    try {
      // Token imzası yetmez: hesap hâlâ var mı, aktif mi, oturum iptal edilmiş mi veritabanından bakılır.
      // Rol de token'dan değil veritabanından alınır (rol değişikliği anında geçerli olur).
      const kullanici = await db.kullanici.findUnique({
        where: { id: cozulen.id },
        select: { id: true, rol: true, aktif: true, token_surumu: true }
      });
      const karar = tokenKarari(cozulen, kullanici);
      if (!karar.gecerli || !kullanici) {
        const k = karar as { durum: 401 | 403; mesaj: string };
        res.status(k.durum).json({ basarili: false, mesaj: k.mesaj });
        return;
      }
      req.kullanici = { id: kullanici.id, rol: kullanici.rol };
      next();
    } catch {
      res.status(500).json({ basarili: false, mesaj: 'Oturum doğrulanırken hata oluştu.' });
    }
  }

  // Token varsa kullanıcıyı çözer, yoksa veya geçersizse sessizce devam eder.
  // Herkese açık ama giriş yapan kullanıcıya göre farklı veri dönen rotalar için.
  static async opsiyonelToken(req: GecisliIstek, _res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const cozulen = jwt.verify(authHeader.split(' ')[1], JWT_SECRET, { algorithms: ['HS256'] }) as { id: string; rol: string; tv?: number };
        const kullanici = await db.kullanici.findUnique({
          where: { id: cozulen.id },
          select: { id: true, rol: true, aktif: true, token_surumu: true }
        });
        if (kullanici && tokenKarari(cozulen, kullanici).gecerli) req.kullanici = { id: kullanici.id, rol: kullanici.rol };
      } catch {
        // geçersiz token: anonim kabul et
      }
    }
    next();
  }

  // tokenDogrula'dan SONRA kullanılmalı. Sadece izin verilen roller geçer.
  static rolKontrol(...izinliRoller: string[]) {
    return (req: GecisliIstek, res: Response, next: NextFunction) => {
      if (!req.kullanici || !izinliRoller.includes(req.kullanici.rol)) {
        res.status(403).json({
          basarili: false,
          mesaj: 'Bu işlem için yetkiniz yok.'
        });
        return;
      }
      next();
    };
  }

  // Şirket içi yetki (RBAC): kullanıcının şirket üyeliğini veritabanından okur (rol değişikliği anında geçerli olur)
  // ve istenen izne sahip değilse 403 döner. İstek nesnesine sirket_id / sirket_rolu eklenir.
  static izinKontrol(izin: Izin) {
    return async (req: GecisliIstek, res: Response, next: NextFunction) => {
      try {
        if (!req.kullanici) { res.status(401).json({ basarili: false, mesaj: 'Oturum bulunamadı.' }); return; }
        const uyelik = await SirketService.uyelikBul(req.kullanici.id);
        if (!uyelik || !izinVarMi(uyelik.sirket_rolu, izin)) {
          res.status(403).json({ basarili: false, mesaj: 'Bu işlem için şirket içi yetkiniz yok.' });
          return;
        }
        req.kullanici.sirket_id = uyelik.sirket_id;
        req.kullanici.sirket_rolu = uyelik.sirket_rolu;
        next();
      } catch {
        res.status(500).json({ basarili: false, mesaj: 'Yetki kontrolü sırasında hata oluştu.' });
      }
    };
  }
}
