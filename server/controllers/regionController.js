import mongoose from 'mongoose';
import Region from '../models/Region.js';
import { asyncHandler } from '../middleware/error.js';

export const listRegions = asyncHandler(async (req, res) => {
  const regions = await Region.find({ state: 'Assam' }).select('-geometry').sort('name').lean();
  res.json({ count: regions.length, regions });
});

export const getRegion = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const region = await Region.findById(req.params.id).lean();
  if (!region) return res.status(404).json({ error: 'Region not found' });
  res.json(region);
});

// FeatureCollection for the Leaflet map (used on Day 12)
export const regionsGeoJSON = asyncHandler(async (req, res) => {
  const regions = await Region.find({ state: 'Assam' }).sort('name').lean();
  res.json({
    type: 'FeatureCollection',
    features: regions.map((r) => ({
      type: 'Feature',
      id: String(r._id),
      properties: { id: String(r._id), name: r.name, state: r.state, areaKm2: r.areaKm2 },
      geometry: r.geometry,
    })),
  });
});