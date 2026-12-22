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
// Yalnızca bilinçli fırlatılan HttpError mesajları istemciye gider. Beklenmeyen hatalar (veritabanı, kod hatası)
// ayrıntısı sızdırılmadan genel mesajla 500 döner; ayrıntı yalnızca sunucu günlüğüne yazılır.
export function hataGonder(res: Response, hata: any, _varsayilanDurum = 400) {
  if (hata instanceof HttpError) {
    res.status(hata.status).json({ basarili: false, mesaj: hata.message });
    return;
  }
  console.error('[beklenmeyen hata]', hata);
  res.status(500).json({ basarili: false, mesaj: 'Beklenmeyen bir hata oluştu. Lütfen daha sonra tekrar deneyin.' });
}
