import { Router } from 'express';
import { JobController } from '../controllers/jobController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

// Herkese açık ilan yayınlama/listeleme yoktur: iş, işverenin taşıyıcıya gönderdiği doğrudan istekle (/api/istekler) başlar.
// Giriş yapılmışsa ilan sahibi tanınır, böylece teklifler sadece sahibine döner
router.get('/:id', AuthMiddleware.tokenDogrula, JobController.getById);
router.patch('/:id/tamamla', AuthMiddleware.tokenDogrula, AuthMiddleware.rolKontrol('isveren', 'admin'), JobController.complete);
router.delete('/:id', AuthMiddleware.tokenDogrula, JobController.deleteJob);

export default router;
