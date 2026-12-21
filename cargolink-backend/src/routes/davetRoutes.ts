import { Router } from 'express';
import { EkipController } from '../controllers/ekipController.js';

const router = Router();
router.get('/:kod', EkipController.davetOnizleme);
export default router;
