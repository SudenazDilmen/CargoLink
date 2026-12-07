import { Router } from 'express';
import { EslestirmeController } from '../controllers/eslestirmeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

// İşveren
router.get('/ilan/:ilanId/tasiyicilar', AuthMiddleware.rolKontrol('isveren', 'admin'), EslestirmeController.tasiyicilar);
router.post('/ilan/:ilanId/davet/:tasiyiciId', AuthMiddleware.rolKontrol('isveren', 'admin'), EslestirmeController.davet);

// Taşıyıcı
router.get('/bana-uygun-ilanlar', AuthMiddleware.rolKontrol('tasiyici'), EslestirmeController.banaUygunIlanlar);
router.get('/konum', AuthMiddleware.rolKontrol('tasiyici'), EslestirmeController.konumGetir);
router.post('/konum', AuthMiddleware.rolKontrol('tasiyici'), EslestirmeController.konumGuncelle);

export default router;
