import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { facts, ask, jobStatus, askSchema } from '../controllers/assistantController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many questions, try again later' },
});

const router = Router();
router.use(requireAuth, limiter);
router.post('/facts', validate(askSchema), facts);
router.post('/ask', validate(askSchema), ask);
router.get('/jobs/:id', jobStatus);

export default router;