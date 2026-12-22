import { Router } from 'express';
import { DegerlendirmeController } from '../controllers/degerlendirmeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/', AuthMiddleware.tokenDogrula, DegerlendirmeController.create);
router.get('/ilan/:ilanId/benim', AuthMiddleware.tokenDogrula, DegerlendirmeController.mineForJob);
// Bir kullanıcının aldığı puanlar herkese açık (profil / ilan detay için)
router.get('/kullanici/:id', AuthMiddleware.tokenDogrula, DegerlendirmeController.listByUser);

export default router;
