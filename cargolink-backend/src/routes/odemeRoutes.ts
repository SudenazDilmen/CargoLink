import { Router } from 'express';
import { OdemeController } from '../controllers/odemeController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

router.get('/ilan/:ilanId', OdemeController.durum);
router.post('/ilan/:ilanId/emanet', AuthMiddleware.rolKontrol('isveren', 'admin'), OdemeController.emanteAl);
router.patch('/ilan/:ilanId/serbest-birak', AuthMiddleware.rolKontrol('isveren', 'admin'), OdemeController.serbestBirak);

export default router;
