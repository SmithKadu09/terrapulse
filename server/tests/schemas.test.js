import test from 'node:test';
import assert from 'node:assert/strict';

process.env.MONGO_URI ??= 'mongodb://127.0.0.1:27017/terrapulse-test';
process.env.JWT_SECRET ??= 'test-secret-not-for-production';
const { createAnalysisSchema } = await import('../controllers/analysisController.js');
const { createReportSchema } = await import('../controllers/reportController.js');
const { askSchema } = await import('../controllers/assistantController.js');

const id = '6b158e386d3599984d114ae0';

test('flood analyses are limited to June-September, drought analyses are not', () => {
  assert.equal(createAnalysisSchema.safeParse({ regionId: id, hazard: 'flood', year: 2020, month: 7 }).success, true);
  assert.equal(createAnalysisSchema.safeParse({ regionId: id, hazard: 'flood', year: 2020, month: 12 }).success, false);
  assert.equal(createAnalysisSchema.safeParse({ regionId: id, hazard: 'drought', year: 2020, month: 12 }).success, true);
});

test('analyses reject bad ids, years and hazards', () => {
  assert.equal(createAnalysisSchema.safeParse({ regionId: 'abc', year: 2020, month: 7 }).success, false);
  assert.equal(createAnalysisSchema.safeParse({ regionId: id, year: 1999, month: 7 }).success, false);
  assert.equal(createAnalysisSchema.safeParse({ regionId: id, hazard: 'cyclone', year: 2020, month: 7 }).success, false);
});

test('reports need a valid year range', () => {
  assert.equal(createReportSchema.safeParse({ regionId: id, fromYear: 2010, toYear: 2020 }).success, true);
  assert.equal(createReportSchema.safeParse({ regionId: id, fromYear: 2020, toYear: 2010 }).success, false);
  assert.equal(createReportSchema.safeParse({ regionId: id, fromYear: 2010, toYear: 2030 }).success, false);
});

test('assistant questions are trimmed and length limited', () => {
  assert.equal(askSchema.parse({ question: '  why was it dry?  ' }).question, 'why was it dry?');
  assert.equal(askSchema.safeParse({ question: 'hi' }).success, false);
  assert.equal(askSchema.safeParse({ question: 'x'.repeat(501) }).success, false);
});