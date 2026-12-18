'use client';

import { useEffect, useState } from 'react';
import { api, downloadReport } from '@/services/api';

const YEARS = Array.from({ length: 24 }, (_, i) => 2000 + i);
const size = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.round((b || 0) / 1e3)} KB`);
const fileName = (r) =>
  `terrapulse-${r.region?.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${r.fromYear}-${r.toYear}.pdf`;

export default function ReportsPage() {
  const [regions, setRegions] = useState([]);
  const [regionId, setRegionId] = useState('');
  const [from, setFrom] = useState(2000);
  const [to, setTo] = useState(2023);
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.reports().then((d) => setList(d.reports)).catch(() => {});

  useEffect(() => {
    api
      .regions()
      .then((d) => {
        setRegions(d.regions);
        setRegionId((d.regions.find((r) => r.name === 'Dibrugarh') ?? d.regions[0])?._id ?? '');
      })
      .catch((e) => setError(e.message));
    load();
  }, []);

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await api.createReport({ regionId, fromYear: from, toYear: to });
      await load();
      await downloadReport(r._id, fileName(r));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function download(r) {
    setError('');
    try {
      await downloadReport(r._id, fileName(r));
    } catch (err) {
      setError(err.message);
    }
  }

  const field = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2';

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">Reports</h1>
      <p className="mb-4 text-sm text-slate-500">
        A PDF summary for one district: key figures, flood and drought charts, how to read them, and the limitations.
      </p>

      <form onSubmit={create} className="mb-6 grid gap-4 rounded-xl bg-white p-5 shadow sm:grid-cols-4">
        <label className="block text-sm font-medium sm:col-span-2">
          District
          <select className={field} value={regionId} onChange={(e) => setRegionId(e.target.value)}>
            {regions.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">
          From
          <select className={field} value={from}
            onChange={(e) => { const v = Number(e.target.value); setFrom(v); if (v > to) setTo(v); }}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium">
          To
          <select className={field} value={to}
            onChange={(e) => { const v = Number(e.target.value); setTo(v); if (v < from) setFrom(v); }}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <div className="sm:col-span-4">
          <button
            disabled={busy || !regionId}
            className="rounded-md bg-emerald-700 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? 'Building the PDF...' : 'Generate and download report'}
          </button>
          {error && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>
      </form>

      <h2 className="mb-2 text-lg font-semibold">Your reports</h2>
      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="px-4 py-2">District</th>
              <th className="px-4 py-2">Years</th>
              <th className="px-4 py-2">Size</th>
              <th className="px-4 py-2">Created</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-4 text-slate-500">No reports yet.</td></tr>
            )}
            {list.map((r) => (
              <tr key={r._id} className="border-t border-slate-100">
                <td className="px-4 py-2">{r.region?.name}</td>
                <td className="px-4 py-2">{r.fromYear} to {r.toYear}</td>
                <td className="px-4 py-2">{size(r.sizeBytes)}</td>
                <td className="px-4 py-2">{new Date(r.createdAt).toLocaleString()}</td>
                <td className="px-4 py-2">
                  <button onClick={() => download(r)} className="text-emerald-700 underline">Download</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}