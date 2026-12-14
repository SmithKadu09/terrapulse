import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { z } from 'zod';
import Region from '../models/Region.js';
import Report from '../models/Report.js';
import { asyncHandler } from '../middleware/error.js';
import { districtReport, MlServiceError } from '../services/mlClient.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const STORAGE = path.resolve(here, '../storage/reports');

export const createReportSchema = z
  .object({
    regionId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid region id'),
    fromYear: z.number().int().min(2000).max(2023),
    toYear: z.number().int().min(2000).max(2023),
  })
  .refine((d) => d.toYear >= d.fromYear, { message: 'End year must not be before start year', path: ['toYear'] });

export const createReport = asyncHandler(async (req, res) => {
  const { regionId, fromYear, toYear } = req.body;
  const region = await Region.findById(regionId).select('name');
  if (!region) return res.status(404).json({ error: 'Region not found' });

  let pdf;
  try {
    pdf = await districtReport(region.name, fromYear, toYear);
  } catch (err) {
    if (err instanceof MlServiceError) return res.status(err.status).json({ error: err.message });
    throw err;
  }

  const report = new Report({ owner: req.user._id, region: region._id, fromYear, toYear, sizeBytes: pdf.length });
  report.fileName = `${report.id}.pdf`;
  await fs.mkdir(STORAGE, { recursive: true });
  await fs.writeFile(path.join(STORAGE, report.fileName), pdf);
  await report.save();

  res.status(201).json({ ...report.toObject(), region: { _id: region._id, name: region.name } });
});

export const listReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ owner: req.user._id })
    .sort('-createdAt')
    .limit(50)
    .populate('region', 'name')
    .lean();
  res.json({ count: reports.length, reports });
});

export const downloadReport = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid id' });
  const report = await Report.findOne({ _id: req.params.id, owner: req.user._id }).populate('region', 'name');
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const slug = report.region.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const niceName = `terrapulse-${slug}-${report.fromYear}-${report.toYear}.pdf`;
  res.download(path.join(STORAGE, report.fileName), niceName, (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'The report file is no longer available' });
  });
});