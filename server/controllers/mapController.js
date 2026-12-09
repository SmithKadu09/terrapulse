import { z } from 'zod';
import Region from '../models/Region.js';
import { asyncHandler } from '../middleware/error.js';
import { floodMap, droughtMap, MlServiceError } from '../services/mlClient.js';

const year = z.coerce.number().int().min(2000).max(2023);
const floodQuery = z.object({ year, month: z.coerce.number().int().min(6).max(9) });
const droughtQuery = z.object({ year, month: z.coerce.number().int().min(1).max(12) });

function mapHandler(querySchema, fetchRows, shape, hint) {
  return asyncHandler(async (req, res) => {
    const q = querySchema.safeParse(req.query);
    if (!q.success) return res.status(400).json({ error: hint });
    const { year, month } = q.data;

    let rows;
    try {
      rows = await fetchRows(year, month);
    } catch (err) {
      if (err instanceof MlServiceError) return res.status(err.status).json({ error: err.message });
      throw err;
    }

    const regions = await Region.find({ state: 'Assam' }).select('name').lean();
    const byName = new Map(regions.map((r) => [r.name.toLowerCase(), r]));
    const data = rows.map((r) => ({
      regionId: byName.get(r.district.toLowerCase())?._id ?? null,
      district: r.district,
      ...shape(r),
    }));
    res.json({ year, month, count: data.length, data });
  });
}

export const floodMapData = mapHandler(
  floodQuery,
  floodMap,
  (r) => ({
    anomalyProbability: r.anomaly_probability,
    susceptibilityProbability: r.susceptibility_probability,
    anomalyCategory: r.anomaly_category,
    inTrainingPeriod: r.in_training_period,
  }),
  'year (2000-2023) and month (6-9) are required'
);

export const droughtMapData = mapHandler(
  droughtQuery,
  droughtMap,
  (r) => ({
    spi1: r.spi1,
    spi3: r.spi3,
    spi6: r.spi6,
    spi3Class: r.spi3_class,
    ndvi: r.ndvi,
    vci: r.vci,
    vciClass: r.vci_class,
    vciAvailable: r.vci_available,
    cdi: r.cdi,
  }),
  'year (2000-2023) and month (1-12) are required'
);