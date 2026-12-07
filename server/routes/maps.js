import { Router } from 'express';
import { floodMapData } from '../controllers/mapController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/flood', requireAuth, floodMapData);

export default router;