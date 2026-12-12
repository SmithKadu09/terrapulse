import mongoose from 'mongoose';
import Analysis from '../models/Analysis.js';
import { asyncHandler } from '../middleware/error.js';
import { explainFlood, MlServiceError } from '../services/mlClient.js';

export const explainAnalysis = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });

  const analysis = await Analysis.findOne({ _id: req.params.id, owner: req.user._id }).populate(
    'region',
    'name'
  );
  if (!analysis) return res.status(404).json({ error: 'Analysis not found' });
  if (analysis.hazard !== 'flood') {
    return res.status(400).json({ error: 'Explanations are available for flood analyses only' });
  }

  const target = req.query.target === 'susceptibility' ? 'susceptibility' : 'anomaly';

  let e;
  try {
    e = await explainFlood(analysis.region.name, analysis.year, analysis.month, target);
  } catch (err) {
    if (err instanceof MlServiceError) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  res.json({
    analysisId: analysis.id,
    target: e.target,
    probability: e.probability,
    baseValue: e.base_value,
    contributions: e.contributions,
    otherShap: e.other_shap,
    otherCount: e.other_count,
  });
});