import test from 'node:test';
import assert from 'node:assert/strict';

const { startJob, getJob, hasRunningJob } = await import('../services/assistantJobs.js');
const tick = () => new Promise((r) => setTimeout(r, 25));

test('a job runs in the background and only its owner can read it', async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const job = startJob('user-1', async () => {
    await gate;
    return { answer: 42 };
  });

  assert.equal(hasRunningJob('user-1'), true);
  assert.equal(hasRunningJob('user-2'), false);
  assert.equal(getJob(job.id, 'user-2'), null);

  release();
  await tick();
  assert.equal(getJob(job.id, 'user-1').status, 'done');
  assert.deepEqual(getJob(job.id, 'user-1').result, { answer: 42 });
  assert.equal(hasRunningJob('user-1'), false);
});

test('failures show a friendly message unless the error is marked user-facing', async () => {
  const hidden = startJob('user-3', async () => {
    throw new Error('stack trace details');
  });
  const shown = startJob('user-4', async () => {
    const e = new Error('ML service unreachable');
    e.isUserFacing = true;
    throw e;
  });
  await tick();
  assert.equal(getJob(hidden.id, 'user-3').status, 'failed');
  assert.equal(getJob(hidden.id, 'user-3').error, 'The explanation could not be written.');
  assert.equal(getJob(shown.id, 'user-4').error, 'ML service unreachable');
});