import { Router } from 'express';
import { davetLimiti } from '../middlewares/limitler.js';
import { EkipController } from '../controllers/ekipController.js';

const router = Router();
router.get('/:kod', davetLimiti, EkipController.davetOnizleme);
export default router;
