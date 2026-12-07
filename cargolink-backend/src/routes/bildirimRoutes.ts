import { Router } from 'express';
import { BildirimController } from '../controllers/bildirimController.js';
import { AuthMiddleware } from '../middlewares/authMiddleware.js';

const router = Router();

router.use(AuthMiddleware.tokenDogrula);

router.get('/', BildirimController.list);
// "hepsini-oku" /:id/oku'dan önce tanımlanmalı
router.patch('/hepsini-oku', BildirimController.markAllRead);
router.patch('/:id/oku', BildirimController.markRead);

export default router;
