import { Router } from 'express';
import { EslestirmeController } from '../controllers/eslestirmeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

// İşveren
router.get('/tasiyicilar', AuthMiddleware.rolKontrol('isveren', 'admin'), EslestirmeController.tasiyiciAra);

// Taşıyıcı
// İlan yayınlama olmadığından ilan-bazlı öneri/davet uçları kaldırıldı; işveren taşıyıcıyı /tasiyicilar aramasından bulup istek gönderir.
router.get('/konum', AuthMiddleware.rolKontrol('tasiyici'), EslestirmeController.konumGetir);
router.post('/konum', AuthMiddleware.rolKontrol('tasiyici'), EslestirmeController.konumGuncelle);

export default router;
