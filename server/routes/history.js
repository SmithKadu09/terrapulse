import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getHistory } from '../controllers/historyController.js';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, try again later' },
});

const router = Router();
router.get('/:regionId', limiter, getHistory);

export default router;