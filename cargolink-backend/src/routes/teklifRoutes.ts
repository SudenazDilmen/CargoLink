import { Router } from 'express';
import { TeklifController } from '../controllers/teklifController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

// Tüm teklif rotaları giriş gerektirir
router.use(AuthMiddleware.tokenDogrula);

// Taşıyıcı kendiliğinden teklif vermez; işveren istek gönderir (/api/istekler), taşıyıcı o isteği kabul/red eder.
router.get('/benim', AuthMiddleware.rolKontrol('tasiyici'), TeklifController.listMine);
router.get('/ilan/:ilanId', AuthMiddleware.rolKontrol('isveren', 'admin'), TeklifController.listByJob);
router.patch('/:id/kabul', AuthMiddleware.rolKontrol('isveren', 'admin'), TeklifController.accept);
router.patch('/:id/red', AuthMiddleware.rolKontrol('isveren', 'admin'), TeklifController.reject);

export default router;
