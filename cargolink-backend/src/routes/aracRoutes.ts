import { Router } from 'express';
import { AracController } from '../controllers/aracController.js';
import { TasiyiciIncelemeController } from '../controllers/tasiyiciIncelemeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('tasiyici'));

router.get('/', AuthMiddleware.izinKontrol('arac.gor'), AracController.liste);
router.post('/', AuthMiddleware.izinKontrol('arac.yonet'), AracController.olustur);
router.put('/:id', AuthMiddleware.izinKontrol('arac.yonet'), AracController.guncelle);

// Araç fotoğrafları (JPG/PNG, araç başına en fazla 5)
router.post('/:id/fotograf', AuthMiddleware.izinKontrol('arac.yonet'), TasiyiciIncelemeController.fotoYukle);
router.delete('/:id/fotograf/:fotoId', AuthMiddleware.izinKontrol('arac.yonet'), TasiyiciIncelemeController.fotoSil);

// İşe araç atama
router.get('/ilan/:ilanId', AuthMiddleware.izinKontrol('tasima.gor'), AracController.ilanAtama);
router.post('/ilan/:ilanId/ata', AuthMiddleware.izinKontrol('tasima.yonet'), AracController.ata);


export default router;
