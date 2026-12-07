import { Router } from 'express';
import {
  createAnalysis,
  listAnalyses,
  getAnalysis,
  getAnalysisResults,
  createAnalysisSchema,
} from '../controllers/analysisController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.post('/', validate(createAnalysisSchema), createAnalysis);
router.get('/', listAnalyses);
router.get('/:id', getAnalysis);
router.get('/:id/results', getAnalysisResults);

export default router;