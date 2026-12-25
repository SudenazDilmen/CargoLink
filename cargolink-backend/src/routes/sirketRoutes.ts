import { Router } from 'express';
import { KurumsalController } from '../controllers/kurumsalController.js';
import { SirketController } from '../controllers/sirketController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

// Üyeliklerim ve aktif şirket
router.get('/uyeliklerim', SirketController.uyeliklerim);
router.put('/aktif', SirketController.aktifSec);

router.get('/', AuthMiddleware.izinKontrol('sirket.gor'), SirketController.benim);
router.put('/', AuthMiddleware.izinKontrol('sirket.yonet'), SirketController.guncelle);


// Kurumsal panel: özet, sürücüler, taşımalar
router.get('/ozet', AuthMiddleware.izinKontrol('sirket.gor'), KurumsalController.ozet);
router.get('/tasimalar', AuthMiddleware.izinKontrol('tasima.gor'), KurumsalController.tasimalar);

export default router;
