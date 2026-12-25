import { Router } from 'express';
import { TeklifBelgeController } from '../controllers/teklifBelgeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula);

router.get('/turler', AuthMiddleware.rolKontrol('isveren'), TeklifBelgeController.turler);
router.get('/ilan/:ilanId', AuthMiddleware.rolKontrol('tasiyici'), TeklifBelgeController.liste);
router.post('/ilan/:ilanId', AuthMiddleware.rolKontrol('tasiyici'), TeklifBelgeController.yukle);

export default router;
