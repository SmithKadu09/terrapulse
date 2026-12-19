import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { floodMapData, droughtMapData } from '../controllers/mapController.js';

// public, derived from open data, so rate limited instead of login-gated
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, try again later' },
});

const router = Router();
router.get('/flood', limiter, floodMapData);
router.get('/drought', limiter, droughtMapData);

export default router;