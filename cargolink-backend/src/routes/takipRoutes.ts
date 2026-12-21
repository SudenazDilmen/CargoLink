import { Router } from 'express';
import { TakipController } from '../controllers/takipController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

router.get('/ilan/:ilanId', TakipController.durum);
router.get('/ilan/:ilanId/gecmis', TakipController.gecmis);
router.post('/ilan/:ilanId/konum', AuthMiddleware.rolKontrol('tasiyici'), TakipController.konumGonder);
router.post('/ilan/:ilanId/asama', AuthMiddleware.rolKontrol('tasiyici'), TakipController.asamaIlerlet);

export default router;
