import { Router } from 'express';
import { ProfilController } from '../controllers/profilController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

router.get('/', ProfilController.getir);
router.put('/', ProfilController.guncelle);

export default router;
