import { Response } from 'express';

// Servis katmanından HTTP durum koduyla birlikte hata fırlatmak için
export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Controller'larda ortak hata yanıtı
export function hataGonder(res: Response, hata: any, varsayilanDurum = 400) {
  const status = hata instanceof HttpError ? hata.status : varsayilanDurum;
  res.status(status).json({
    basarili: false,
    mesaj: hata?.message || 'Beklenmeyen bir hata oluştu.'
  });
}
