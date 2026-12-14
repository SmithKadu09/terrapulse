import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createReport,
  listReports,
  downloadReport,
  createReportSchema,
} from '../controllers/reportController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports requested, try again later' },
});

const router = Router();
router.use(requireAuth);
router.post('/', limiter, validate(createReportSchema), createReport);
router.get('/', listReports);
router.get('/:id/download', downloadReport);

export default router;