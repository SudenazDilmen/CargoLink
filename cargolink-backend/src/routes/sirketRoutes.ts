import { Router } from 'express';
import { SirketController } from '../controllers/sirketController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

router.get('/', AuthMiddleware.izinKontrol('sirket.gor'), SirketController.benim);
router.put('/', AuthMiddleware.izinKontrol('sirket.yonet'), SirketController.guncelle);

export default router;
