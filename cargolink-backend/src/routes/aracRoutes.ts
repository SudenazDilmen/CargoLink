import { Router } from 'express';
import { AracController } from '../controllers/aracController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

// Sürücünün kendi görevleri (araç yönetimi izni gerekmez)
router.get('/gorevlerim', AuthMiddleware.izinKontrol('tasima.gor'), AracController.gorevlerim);

router.get('/', AuthMiddleware.izinKontrol('arac.gor'), AracController.liste);
router.post('/', AuthMiddleware.izinKontrol('arac.yonet'), AracController.olustur);
router.put('/:id', AuthMiddleware.izinKontrol('arac.yonet'), AracController.guncelle);

// İşe araç atama
router.get('/ilan/:ilanId', AuthMiddleware.izinKontrol('tasima.gor'), AracController.ilanAtama);
router.post('/ilan/:ilanId/ata', AuthMiddleware.izinKontrol('tasima.yonet'), AracController.ata);

router.post('/ilan/:ilanId/surucu', AuthMiddleware.izinKontrol('arac.yonet'), AracController.surucuAta);

export default router;
