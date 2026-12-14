import { env } from '../config/env.js';

export class MlServiceError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

async function call(path, { method = 'GET', body, timeoutMs = 15000 } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (env.mlApiKey) headers['X-API-Key'] = env.mlApiKey;

  let res;
  try {
    res = await fetch(`${env.mlServiceUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new MlServiceError(
      err.name === 'TimeoutError' ? 'ML service timed out' : 'ML service unreachable',
      503
    );
  }

  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json()).detail;
    } catch {
      /* non-JSON error body */
    }
    throw new MlServiceError(
      typeof detail === 'string' && detail ? detail : `ML service error (${res.status})`,
      res.status === 404 ? 404 : 502
    );
  }
  return res.json();
}

export const predictFlood = (district, year, month) =>
  call('/ml/flood/predict', { method: 'POST', body: { district, year, month } });

export const floodMap = (year, month) => call(`/ml/flood/map?year=${year}&month=${month}`);

export const droughtIndicators = (district, year, month) =>
  call('/ml/drought/indicators', { method: 'POST', body: { district, year, month } });

export const droughtMap = (year, month) => call(`/ml/drought/map?year=${year}&month=${month}`);

export const districtHistory = (district) =>
  call(`/ml/history?district=${encodeURIComponent(district)}`);

export const explainFlood = (district, year, month, target) =>
  call('/ml/flood/explain', { method: 'POST', body: { district, year, month, target } });

export const mlHealth = () => call('/health', { timeoutMs: 3000 });

export const askAssistant = (question, generate) =>
  call('/ml/assistant/query', { method: 'POST', body: { question, generate }, timeoutMs: generate ? 300000 : 30000 });

export async function districtReport(district, fromYear, toYear) {
  const headers = { 'Content-Type': 'application/json' };
  if (env.mlApiKey) headers['X-API-Key'] = env.mlApiKey;
  let res;
  try {
    res = await fetch(`${env.mlServiceUrl}/ml/report/district`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ district, from_year: fromYear, to_year: toYear }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (err) {
    throw new MlServiceError(
      err.name === 'TimeoutError' ? 'ML service timed out' : 'ML service unreachable',
      503
    );
  }
  if (!res.ok) throw new MlServiceError(`The report could not be generated (${res.status})`, 502);
  return Buffer.from(await res.arrayBuffer());
}