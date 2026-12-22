import { Router } from 'express';
import { IptalController } from '../controllers/iptalController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('isveren', 'tasiyici'));

router.get('/ilan/:ilanId', IptalController.durum);
router.post('/ilan/:ilanId', IptalController.iptalEt);
router.patch('/talep/:talepId/yanit', IptalController.yanitla);
router.delete('/talep/:talepId', IptalController.geriCek);

export default router;
