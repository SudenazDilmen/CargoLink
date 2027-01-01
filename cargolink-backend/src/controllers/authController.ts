import { Request, Response } from 'express';
import { AuthService } from '../services/authService.js';
import { mesajlar } from '../services/basvuru.js';
import { HttpError } from '../utils/httpError.js';

function hata(res:Response,e:unknown){
  if(e instanceof HttpError) res.status(e.status).json({basarili:false,mesaj:e.message});
  else if((e as {code?:string})?.code==='P2002')
    res.status(409).json({basarili:false,mesaj:'E-posta veya telefon zaten kayıtlı. Taşıyıcı başvurunuzu mevcut hesabınızla güncelleyebilirsiniz.'});
  else res.status(500).json({basarili:false,mesaj:'İşlem tamamlanamadı. Lütfen tekrar deneyin.'});
}

export class AutoController {
  static async register(req:Request,res:Response){
    try {
      const veri=await AuthService.registerUser(req.body??{});
      if('durum' in veri) res.status(202).json({basarili:true,mesaj:'Başvuru alındı. '+mesajlar[veri.durum],veri});
      else res.status(201).json({basarili:true,mesaj:'Hesap oluşturuldu.',veri});
    } catch(e){hata(res,e)}
  }
  static async yenile(req:Request,res:Response){
    try {
      const veri=await AuthService.yenile(req.body??{});
      res.status(202).json({basarili:true,mesaj:'Başvuru güncellendi. '+mesajlar[veri.durum],veri});
    } catch(e){hata(res,e)}
  }
  static async login(req:Request,res:Response){
    try {
      const veri=await AuthService.loginUser(req.body??{});
      res.json({basarili:true,mesaj:'Giriş başarılı.',veri});
    } catch(e){hata(res,e)}
  }
}
