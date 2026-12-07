import { z } from 'zod';
import Region from '../models/Region.js';
import { asyncHandler } from '../middleware/error.js';
import { floodMap, MlServiceError } from '../services/mlClient.js';

const querySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2023),
  month: z.coerce.number().int().min(6).max(9),
});

// One probability per district for a given year and month (feeds the Day 12 choropleth)
export const floodMapData = asyncHandler(async (req, res) => {
  const q = querySchema.safeParse(req.query);
  if (!q.success) {
    return res.status(400).json({ error: 'year (2000-2023) and month (6-9) are required' });
  }
  const { year, month } = q.data;

  let rows;
  try {
    rows = await floodMap(year, month);
  } catch (err) {
    if (err instanceof MlServiceError) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  const regions = await Region.find({ state: 'Assam' }).select('name').lean();
  const byName = new Map(regions.map((r) => [r.name.toLowerCase(), r]));

  const data = rows.map((r) => ({
    regionId: byName.get(r.district.toLowerCase())?._id ?? null,
    district: r.district,
    anomalyProbability: r.anomaly_probability,
    susceptibilityProbability: r.susceptibility_probability,
    anomalyCategory: r.anomaly_category,
    inTrainingPeriod: r.in_training_period,
  }));

  res.json({ year, month, count: data.length, data });
});