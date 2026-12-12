import { Router } from 'express';
import {
  createAnalysis,
  listAnalyses,
  getAnalysis,
  getAnalysisResults,
  createAnalysisSchema,
} from '../controllers/analysisController.js';
import { explainAnalysis } from '../controllers/explainController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.post('/', validate(createAnalysisSchema), createAnalysis);
router.get('/', listAnalyses);
router.get('/:id', getAnalysis);
router.get('/:id/results', getAnalysisResults);
router.get('/:id/explanation', explainAnalysis);

export default router;