import { Router } from 'express';
import { TeklifController } from '../controllers/teklifController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

// Tüm teklif rotaları giriş gerektirir
router.use(AuthMiddleware.tokenDogrula);

router.post('/', AuthMiddleware.rolKontrol('tasiyici'), AuthMiddleware.izinKontrol('teklif.ver'), TeklifController.create);
router.get('/benim', AuthMiddleware.rolKontrol('tasiyici'), TeklifController.listMine);
router.get('/ilan/:ilanId', AuthMiddleware.rolKontrol('isveren', 'admin'), TeklifController.listByJob);
router.put('/:id', AuthMiddleware.rolKontrol('tasiyici'), AuthMiddleware.izinKontrol('teklif.ver'), TeklifController.update);
router.patch('/:id/kabul', AuthMiddleware.rolKontrol('isveren', 'admin'), TeklifController.accept);
router.patch('/:id/red', AuthMiddleware.rolKontrol('isveren', 'admin'), TeklifController.reject);

export default router;
