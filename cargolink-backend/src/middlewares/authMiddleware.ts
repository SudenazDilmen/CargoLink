import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import db from '../config/db.js';
import { dogrulanmisTasiyici } from '../services/basvuru.js';
import { JWT_SECRET } from '../config/jwt.js';


export interface GecisliIstek extends Request {
  kullanici?: {
    id: string;
    rol: string;
  };
}

export class AuthMiddleware {
  static async tokenDogrula(req: GecisliIstek, res: Response, next: NextFunction) {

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
      
      const {id,rol}=cozulenToken;
      if(typeof id!=='string' || (rol!=='isveren' && rol!=='tasiyici') ||
        !await db.kullanici.count({where:rol==='tasiyici'?{...dogrulanmisTasiyici,id}:{id,rol,aktif:true}})){
        res.status(401).json({basarili:false,mesaj:'Etkin oturum veya doğrulanmış taşıyıcı kaydı yok.'});
        return;
      }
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
}
