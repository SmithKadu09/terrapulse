import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';

// env must be set before the app is imported (config/env.js reads it on load)
process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/terrapulse-test';
process.env.JWT_SECRET ??= 'test-secret-not-for-production';
process.env.NODE_ENV = 'test';
const { default: app } = await import('../app.js');

const SOME_ID = '6b158e386d3599984d114ae0';

test('health responds without a database', async () => {
  const res = await request(app).get('/api/v1/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('unknown routes return a JSON 404', async () => {
  const res = await request(app).get('/api/v1/nothing-here');
  assert.equal(res.status, 404);
  assert.match(res.body.error, /Not found/);
});

test('protected routes reject requests without a token', async () => {
  for (const p of [
    '/api/v1/auth/me',
    '/api/v1/analyses',
    '/api/v1/reports',
  ]) {
    const res = await request(app).get(p);
    assert.equal(res.status, 401, p);
  }
  const post = await request(app).post('/api/v1/assistant/ask').send({ question: 'hello there' });
  assert.equal(post.status, 401);
});

test('a token signed with the wrong secret is rejected', async () => {
  const bad = jwt.sign({ sub: SOME_ID }, 'some-other-secret');
  const res = await request(app).get('/api/v1/analyses').set('Authorization', `Bearer ${bad}`);
  assert.equal(res.status, 401);
});

test('an expired token is rejected', async () => {
  const old = jwt.sign({ sub: SOME_ID }, process.env.JWT_SECRET, { expiresIn: -10 });
  const res = await request(app).get('/api/v1/analyses').set('Authorization', `Bearer ${old}`);
  assert.equal(res.status, 401);
});

test('registration validates input before touching the database', async () => {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: 'A', email: 'not-an-email', password: 'short' });
  assert.equal(res.status, 400);
  assert.ok(res.body.details.length >= 3);
});

test('oversized request bodies are refused', async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'a@b.co', password: 'x'.repeat(20000) });
  assert.equal(res.status, 413);
});

test('map and history endpoints are public and validate their input', async () => {
  const bad = await request(app).get('/api/v1/maps/flood?year=2020&month=12');
  assert.equal(bad.status, 400);
  const badId = await request(app).get('/api/v1/history/not-an-id');
  assert.equal(badId.status, 400);
});
