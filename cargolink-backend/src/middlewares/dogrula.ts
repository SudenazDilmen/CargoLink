import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ilkHata } from '../validators/authSemalari.js';

// Merkezi girdi doğrulaması: geçerliyse temizlenmiş gövdeyi req.body'ye yazar, değilse 400 döner.
export function govdeDogrula(sema: z.ZodType) {
  return (req: Request, res: Response, next: NextFunction) => {
    const sonuc = sema.safeParse(req.body ?? {});
    if (!sonuc.success) {
      res.status(400).json({ basarili: false, mesaj: ilkHata(sonuc.error) });
      return;
    }
    req.body = sonuc.data;
    next();
  };
}
