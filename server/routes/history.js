import { Router } from 'express';
import { getHistory } from '../controllers/historyController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/:regionId', requireAuth, getHistory);

export default router;
