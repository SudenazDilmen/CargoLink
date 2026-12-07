import { Router } from 'express';
import { RotaController } from '../controllers/rotaController.js';

const router = Router();

// Herkese açık: giriş gerekmez
router.get('/sehirler', RotaController.sehirler);
router.get('/mesafe', RotaController.mesafe);

export default router;
