const BASE = '/api/v1';
const TOKEN_KEY = 'terrapulse_token';

export const getToken = () =>
  typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);

export const setToken = (token) => {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is the API running?', 0);
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // an expired or invalid token on a protected call logs the user out everywhere
    if (res.status === 401 && token && !path.startsWith('/auth/login')) {
      setToken(null);
      window.dispatchEvent(new Event('auth:expired'));
    }
    const detail = data?.details?.map((d) => d.message).join(', ');
    throw new ApiError(detail || data?.error || `Request failed (${res.status})`, res.status, data?.details);
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  regions: () => request('/regions'),
  createAnalysis: (body) => request('/analyses', { method: 'POST', body }),
  analyses: () => request('/analyses'),
  results: (id) => request(`/analyses/${id}/results`),
  regionsGeoJSON: () => request('/regions/geojson'),
  floodMap: (year, month) => request(`/maps/flood?year=${year}&month=${month}`),
  droughtMap: (year, month) => request(`/maps/drought?year=${year}&month=${month}`),
    history: (regionId) => request(`/history/${regionId}`),
  explanation: (id, target) => request(`/analyses/${id}/explanation?target=${target}`),
  assistantFacts: (question) => request('/assistant/facts', { method: 'POST', body: { question } }),
  assistantAsk: (question) => request('/assistant/ask', { method: 'POST', body: { question } }),
  assistantJob: (id) => request(`/assistant/jobs/${id}`),
  reports: () => request('/reports'),
  createReport: (body) => request('/reports', { method: 'POST', body }),
};
export async function downloadReport(id, fileName) {
  const res = await fetch(`${BASE}/reports/${id}/download`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) throw new ApiError('The download failed', res.status);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}