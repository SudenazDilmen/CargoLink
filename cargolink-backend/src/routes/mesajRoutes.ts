import { Router } from 'express';
import { MesajController } from '../controllers/mesajController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

// "konusmalar" /ilan/:ilanId'den daha özel olduğu için ayrı yol; çakışma yok
router.get('/ilan/:ilanId/konusmalar', MesajController.konusmalar);
router.get('/ilan/:ilanId', MesajController.liste);
router.post('/ilan/:ilanId', MesajController.gonder);

export default router;
