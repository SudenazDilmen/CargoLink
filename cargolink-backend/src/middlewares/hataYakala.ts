import type { NextFunction, Request, Response } from 'express';

// Tanımsız /api yolları için JSON 404 (HTML sayfası ve yol bilgisi sızdırılmaz)
export function bulunamadi(_req: Request, res: Response) {
  res.status(404).json({ basarili: false, mesaj: 'İstenen kaynak bulunamadı.' });
}

// Son hata yakalayıcı: gövde ayrıştırma hataları (bozuk JSON, çok büyük gövde) ve beklenmeyenler.
// Yığın izi (stack) ve iç ayrıntılar istemciye ASLA gönderilmez.
export function hataYakalayici(hata: any, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(hata);
  if (hata?.type === 'entity.parse.failed') { res.status(400).json({ basarili: false, mesaj: 'İstek gövdesi geçerli bir JSON değil.' }); return; }
  if (hata?.type === 'entity.too.large') { res.status(413).json({ basarili: false, mesaj: 'İstek gövdesi çok büyük.' }); return; }
  console.error('[işlenmeyen hata]', hata);
  res.status(500).json({ basarili: false, mesaj: 'Beklenmeyen bir hata oluştu. Lütfen daha sonra tekrar deneyin.' });
}
