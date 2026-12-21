import { Router } from 'express';
import { baglantiTokeniDogrula } from '../utils/imzaliBaglanti.js';
import { imzaAnahtari, dosyaGonder } from '../utils/dosyaYanit.js';
import { hataGonder } from '../utils/httpError.js';

const router = Router();

// İmzalı bağlantı ile dosya: oturum gerekmez, ama imza geçerli ve süre dolmamış olmalı (60 sn)
router.get('/:token', async (req, res) => {
  const v = baglantiTokeniDogrula(req.params.token, imzaAnahtari);
  if (!v) { res.status(403).json({ basarili: false, mesaj: 'Bağlantı geçersiz veya süresi dolmuş.' }); return; }
  try { await dosyaGonder(res, { anahtar: v.k, mime: v.m, ad: v.a }); } catch (h) { hataGonder(res, h); }
});

export default router;
