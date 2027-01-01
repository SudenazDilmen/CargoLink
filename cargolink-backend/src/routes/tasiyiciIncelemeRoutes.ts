import { Router } from 'express';
import { TasiyiciIncelemeController } from '../controllers/tasiyiciIncelemeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula);

// Fotoğraf bağlantısı: işveren/admin ve aracın kendi şirketi (servis ayrıca denetler)
router.get('/foto/:fotoId/baglanti', AuthMiddleware.rolKontrol('isveren', 'admin', 'tasiyici'), TasiyiciIncelemeController.fotoBaglanti);
// Taşıyıcıyı inceleme: işveren ve admin
router.get('/:sirketId', AuthMiddleware.rolKontrol('isveren', 'admin'), TasiyiciIncelemeController.incele);

export default router;
