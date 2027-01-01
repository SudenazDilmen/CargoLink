import { Router } from 'express';
import { IstekController } from '../controllers/istekController.js';
import { govdeDogrula } from '../middlewares/dogrula.js';
import { istekSemasi } from '../validators/ilanSemasi.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula);

// İşveren: taşıyıcıya doğrudan iş isteği gönderir
router.post('/', AuthMiddleware.rolKontrol('isveren'), govdeDogrula(istekSemasi), IstekController.gonder);
router.get('/gonderilen', AuthMiddleware.rolKontrol('isveren'), IstekController.gonderilen);

// Taşıyıcı: gelen istekler ve karar
router.get('/gelen', AuthMiddleware.rolKontrol('tasiyici'), IstekController.gelen);
router.post('/:id/kabul', AuthMiddleware.rolKontrol('tasiyici'), IstekController.kabul);
router.post('/:id/red', AuthMiddleware.rolKontrol('tasiyici'), IstekController.reddet);

// İki taraf için ortak detay (yetki serviste: yalnızca işveren ve hedef şirket)
router.get('/detay/:ilanId', AuthMiddleware.rolKontrol('isveren', 'tasiyici'), IstekController.detay);

export default router;
