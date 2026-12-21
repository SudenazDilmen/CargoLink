import { Router } from 'express';
import { AracController } from '../controllers/aracController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

router.get('/', AuthMiddleware.izinKontrol('filo.gor'), AracController.filo);

export default router;
