import crypto from 'node:crypto';

// In-memory background jobs: one process, results kept for 10 minutes.
const jobs = new Map();
const TTL_MS = 10 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [id, j] of jobs) if (now - j.updatedAt > TTL_MS) jobs.delete(id);
}, 60_000).unref();

export function hasRunningJob(userId) {
  for (const j of jobs.values()) if (j.userId === userId && j.status === 'running') return true;
  return false;
}

export function startJob(userId, work) {
  const job = {
    id: crypto.randomUUID(),
    userId,
    status: 'running',
    startedAt: Date.now(),
    updatedAt: Date.now(),
    result: null,
    error: null,
  };
  jobs.set(job.id, job);
  work()
    .then((r) => {
      job.status = 'done';
      job.result = r;
    })
    .catch((e) => {
      job.status = 'failed';
      job.error = e?.isUserFacing ? e.message : 'The explanation could not be written.';
    })
    .finally(() => {
      job.updatedAt = Date.now();
    });
  return job;
}

export function getJob(id, userId) {
  const j = jobs.get(id);
  return j && j.userId === userId ? j : null;
}