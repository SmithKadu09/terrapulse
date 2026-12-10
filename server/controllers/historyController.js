import mongoose from 'mongoose';
import Region from '../models/Region.js';
import { asyncHandler } from '../middleware/error.js';
import { districtHistory, MlServiceError } from '../services/mlClient.js';

export const getHistory = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.regionId)) {
    return res.status(400).json({ error: 'Invalid id' });
  }
  const region = await Region.findById(req.params.regionId).select('name state').lean();
  if (!region) return res.status(404).json({ error: 'Region not found' });

  let h;
  try {
    h = await districtHistory(region.name);
  } catch (err) {
    if (err instanceof MlServiceError) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  res.json({
    region: { id: region._id, name: region.name },
    flood: h.flood.map((r) => ({
      year: r.year,
      month: r.month,
      anomalyProbability: r.anomaly_probability,
      susceptibilityProbability: r.susceptibility_probability,
      anomalyCategory: r.anomaly_category,
      inTrainingPeriod: r.in_training_period,
    })),
    drought: h.drought.map((r) => ({
      year: r.year,
      month: r.month,
      spi1: r.spi1,
      spi3: r.spi3,
      spi6: r.spi6,
      spi3Class: r.spi3_class,
      vci: r.vci,
      vciAvailable: r.vci_available,
      cdi: r.cdi,
    })),
  });
});