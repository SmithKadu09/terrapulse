import mongoose from 'mongoose';
import { z } from 'zod';
import Analysis from '../models/Analysis.js';
import Region from '../models/Region.js';
import RiskResult from '../models/RiskResult.js';
import { asyncHandler } from '../middleware/error.js';
import { predictFlood, droughtIndicators, MlServiceError } from '../services/mlClient.js';

export const createAnalysisSchema = z
  .object({
    regionId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid region id'),
    hazard: z.enum(['flood', 'drought']).default('flood'),
    year: z.number().int().min(2000).max(2023),
    month: z.number().int().min(1).max(12),
  })
  .refine((d) => d.hazard !== 'flood' || (d.month >= 6 && d.month <= 9), {
    message: 'Flood analysis covers June-September only',
    path: ['month'],
  });

async function runFlood(analysis, region) {
  const p = await predictFlood(region.name, analysis.year, analysis.month);
  return RiskResult.create({
    analysis: analysis._id,
    hazard: 'flood',
    anomalyProbability: p.anomaly_probability,
    susceptibilityProbability: p.susceptibility_probability,
    anomalyCategory: p.anomaly_category,
    inTrainingPeriod: p.in_training_period,
    modelVersion: p.model_version || 'unknown',
  });
}

async function runDrought(analysis, region) {
  const d = await droughtIndicators(region.name, analysis.year, analysis.month);
  return RiskResult.create({
    analysis: analysis._id,
    hazard: 'drought',
    modelVersion: 'indicators-v1',
    drought: {
      spi1: d.spi1,
      spi3: d.spi3,
      spi6: d.spi6,
      spi3Class: d.spi3_class,
      ndvi: d.ndvi,
      vci: d.vci,
      vciClass: d.vci_class,
      vciAvailable: d.vci_available,
      cdi: d.cdi,
    },
  });
}

export const createAnalysis = asyncHandler(async (req, res) => {
  const { regionId, hazard, year, month } = req.body;

  const region = await Region.findById(regionId).select('name state');
  if (!region) return res.status(404).json({ error: 'Region not found' });

  const analysis = await Analysis.create({
    owner: req.user._id,
    region: region._id,
    hazard,
    year,
    month,
    status: 'running',
  });

  try {
    const result = await (hazard === 'flood' ? runFlood(analysis, region) : runDrought(analysis, region));
    analysis.status = 'done';
    await analysis.save();
    return res.status(201).json({ analysis, result });
  } catch (err) {
    analysis.status = 'failed';
    analysis.error = String(err.message).slice(0, 300);
    await analysis.save();
    if (err instanceof MlServiceError) {
      return res.status(err.status).json({ error: err.message, analysisId: analysis.id });
    }
    throw err;
  }
});

export const listAnalyses = asyncHandler(async (req, res) => {
  const analyses = await Analysis.find({ owner: req.user._id })
    .sort('-createdAt')
    .limit(50)
    .populate('region', 'name state')
    .lean();
  res.json({ count: analyses.length, analyses });
});

async function ownedAnalysis(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: 'Invalid id' });
    return null;
  }
  const analysis = await Analysis.findOne({ _id: req.params.id, owner: req.user._id }).populate(
    'region',
    'name state areaKm2'
  );
  if (!analysis) res.status(404).json({ error: 'Analysis not found' });
  return analysis;
}

export const getAnalysis = asyncHandler(async (req, res) => {
  const analysis = await ownedAnalysis(req, res);
  if (analysis) res.json(analysis);
});

export const getAnalysisResults = asyncHandler(async (req, res) => {
  const analysis = await ownedAnalysis(req, res);
  if (!analysis) return;
  const result = await RiskResult.findOne({ analysis: analysis._id }).lean();
  if (!result) return res.status(404).json({ error: `No result (analysis status: ${analysis.status})` });
  res.json({ analysis, result });
});