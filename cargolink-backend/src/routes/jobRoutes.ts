import { Router } from 'express';
import { JobController } from '../controllers/jobController.js';
import { govdeDogrula } from '../middlewares/dogrula.js';
import { ilanSemasi } from '../validators/ilanSemasi.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/', AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('isveren', 'admin'), govdeDogrula(ilanSemasi), JobController.create);
router.get('/', AuthMiddleware.tokenDogrula ,JobController.listAll);
router.get('/benim', AuthMiddleware.tokenDogrula, JobController.listMine);
// Giriş yapılmışsa ilan sahibi tanınır, böylece teklifler sadece sahibine döner
router.get('/:id', AuthMiddleware.tokenDogrula, JobController.getById);
router.patch('/:id/tamamla', AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('isveren', 'admin'), JobController.complete);
router.delete('/:id', AuthMiddleware.tokenDogrula, JobController.deleteJob);

export default router;
