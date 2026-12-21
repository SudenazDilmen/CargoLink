import { Router } from 'express';
import { HesapController } from '../controllers/hesapController.js';
import { AutoController } from '../controllers/authController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';
import { govdeDogrula } from '../middlewares/dogrula.js';
import { girisLimiti, kayitLimiti } from '../middlewares/limitler.js';
import { kayitSemasi, girisSemasi } from '../validators/authSemalari.js';

const router = Router();

// Kullanıcı Kayıt Rotası (POST /api/auth/register)
router.post('/register', kayitLimiti, govdeDogrula(kayitSemasi), AutoController.register);

// Kullanıcı Giriş Rotası (POST /api/auth/login)
router.post('/login', girisLimiti, govdeDogrula(girisSemasi), AutoController.login);

// Tüm cihazlardaki oturumları kapatır (POST /api/auth/oturumlari-kapat)
router.post('/oturumlari-kapat', AuthMiddleware.tokenDogrula, AutoController.oturumlariKapat);

// Kendi hesabını kapatır (şifre ister; hesap silinmez, pasifleşir)
router.post('/hesabi-kapat', girisLimiti, AuthMiddleware.tokenDogrula, HesapController.kendiniKapat);

export default router;
