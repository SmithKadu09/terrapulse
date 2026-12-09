import { Router } from 'express';
import { floodMapData, droughtMapData } from '../controllers/mapController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/flood', requireAuth, floodMapData);
router.get('/drought', requireAuth, droughtMapData);

export default router;