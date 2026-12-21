import { Router } from 'express';
import { HesapController } from '../controllers/hesapController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('admin'));
router.patch('/:id/durum', HesapController.durumDegistir);

export default router;
