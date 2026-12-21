import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config/jwt.js';
import { izinVarMi, Izin } from '../config/izinler.js';
import { SirketService } from '../services/sirketService.js';


export interface GecisliIstek extends Request {
  kullanici?: {
    id: string;
    rol: string;
    sirket_id?: string;
    sirket_rolu?: string;
  };
}

export class AuthMiddleware {
  static tokenDogrula(req: GecisliIstek, res: Response, next: NextFunction) {

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
       res.status(401).json({
        basarili: false,
        mesaj: 'Yetkilendirme başarısız. Token bulunamadı!'
      });
      return;
    }


    const token = authHeader.split(' ')[1];

    try {
      

      const cozulenToken = jwt.verify(token, JWT_SECRET) as { id: string; rol: string };
      
      req.kullanici = {
        id: cozulenToken.id,
        rol: cozulenToken.rol
      };


      next();
    } catch (hata) {
       // 401: frontend'deki axios interceptor bu durumda oturumu kapatıp giriş sayfasına yönlendirir
       res.status(401).json({
        basarili: false,
        mesaj: 'Geçersiz veya süresi dolmuş token!'
      });
       return;
    }
  }

  // Token varsa kullanıcıyı çözer, yoksa veya geçersizse sessizce devam eder.
  // Herkese açık ama giriş yapan kullanıcıya göre farklı veri dönen rotalar için.
  static opsiyonelToken(req: GecisliIstek, _res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const cozulenToken = jwt.verify(authHeader.split(' ')[1], JWT_SECRET) as { id: string; rol: string };
        req.kullanici = { id: cozulenToken.id, rol: cozulenToken.rol };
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
