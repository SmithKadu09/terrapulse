import { z } from 'zod';
import { asyncHandler } from '../middleware/error.js';
import { askAssistant, MlServiceError } from '../services/mlClient.js';
import { hasRunningJob, startJob, getJob } from '../services/assistantJobs.js';

export const askSchema = z.object({ question: z.string().trim().min(3).max(500) });

const shape = (r) => ({
  entities: r.entities,
  retrieval: r.retrieval,
  model: r.model,
  sources: r.sources,
  answer: r.answer,
  caveats: r.caveats ?? [],
  unsupportedNumbers: r.grounding?.unsupported_numbers ?? [],
  seconds: r.seconds,
  stats: r.stats ?? null,
});

// fast: data lookups and caveats only, no language model
export const facts = asyncHandler(async (req, res) => {
  try {
    res.json(shape(await askAssistant(req.body.question, false)));
  } catch (err) {
    if (err instanceof MlServiceError) return res.status(err.status).json({ error: err.message });
    throw err;
  }
});

// slow: starts a background job and returns at once
export const ask = asyncHandler(async (req, res) => {
  const uid = String(req.user._id);
  if (hasRunningJob(uid)) {
    return res.status(429).json({ error: 'An explanation is already being written. Wait for it to finish.' });
  }
  const job = startJob(uid, async () => {
    try {
      return shape(await askAssistant(req.body.question, true));
    } catch (err) {
      if (err instanceof MlServiceError) err.isUserFacing = true;
      throw err;
    }
  });
  res.status(202).json({ jobId: job.id });
});

export const jobStatus = (req, res) => {
  const j = getJob(req.params.id, String(req.user._id));
  if (!j) return res.status(404).json({ error: 'Job not found or expired' });
  const base = { status: j.status, elapsedSeconds: Math.round((Date.now() - j.startedAt) / 1000) };
  if (j.status === 'done') return res.json({ ...base, result: j.result });
  if (j.status === 'failed') return res.json({ ...base, error: j.error });
  res.json(base);
};