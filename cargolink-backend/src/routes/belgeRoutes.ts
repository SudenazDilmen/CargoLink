import { Router } from 'express';
import { BelgeController } from '../controllers/belgeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula);

// Yönetici
router.get('/admin', AuthMiddleware.rolKontrol('admin'), BelgeController.adminListe);
router.patch('/:belgeId/karar', AuthMiddleware.rolKontrol('admin'), BelgeController.karar);
router.post('/ilan/:ilanId/eksik-bildir', AuthMiddleware.rolKontrol('admin'), BelgeController.eksikBildir);

// İlan bazlı (yetki servis katmanında ilan ilişkisine göre kontrol edilir)
router.get('/ilan/:ilanId', BelgeController.liste);
router.post('/ilan/:ilanId', AuthMiddleware.rolKontrol('isveren', 'tasiyici'), BelgeController.yukle);
router.patch('/ilan/:ilanId/tasima-turu', AuthMiddleware.rolKontrol('isveren'), BelgeController.tasimaTuru);
router.get('/:belgeId/dosya', BelgeController.dosya);
router.get('/:belgeId/dosya-baglanti', BelgeController.baglanti);

export default router;
