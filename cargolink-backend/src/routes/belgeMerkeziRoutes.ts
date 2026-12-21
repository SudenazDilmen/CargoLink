import { Router } from 'express';
import { BelgeMerkeziController as C } from '../controllers/belgeMerkeziController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

// Merkezi belge ekranı. Herkes giriş yapmış olmalı; görünürlük servis katmanında kullanıcıya göre daraltılır:
// platform yöneticisi tüm belgeleri görür ve karar verir; şirket kullanıcıları yalnızca yetkili oldukları belgeleri görür.
const router = Router();
router.use(AuthMiddleware.tokenDogrula);

router.get('/', C.liste);
router.get('/karsilastir', C.karsilastir);
router.post('/sure-kontrolu', AuthMiddleware.rolKontrol('admin'), C.sureKontrol);
router.get('/:belgeId/gecmis', C.gecmis);
router.patch('/:belgeId/sorumlu', C.sorumluAta);

export default router;
