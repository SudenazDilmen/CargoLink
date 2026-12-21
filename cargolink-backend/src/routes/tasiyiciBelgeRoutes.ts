import { Router } from 'express';
import { TasiyiciBelgeController } from '../controllers/tasiyiciBelgeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula);

router.get('/admin', AuthMiddleware.rolKontrol('admin'), TasiyiciBelgeController.adminListe);
router.patch('/:belgeId/karar', AuthMiddleware.rolKontrol('admin'), TasiyiciBelgeController.karar);

router.get('/', AuthMiddleware.rolKontrol('tasiyici'), TasiyiciBelgeController.liste);
router.post('/', AuthMiddleware.rolKontrol('tasiyici'), TasiyiciBelgeController.yukle);
router.get('/:belgeId/dosya', AuthMiddleware.rolKontrol('tasiyici', 'admin'), TasiyiciBelgeController.dosya);
router.get('/:belgeId/dosya-baglanti', AuthMiddleware.rolKontrol('tasiyici', 'admin'), TasiyiciBelgeController.baglanti);

export default router;
