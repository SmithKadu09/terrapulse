'use client';

import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import Explain from '@/components/Explain';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const FLOOD_MONTHS = [6, 7, 8, 9];
const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const YEARS = Array.from({ length: 24 }, (_, i) => 2023 - i);

const FLOOD_CATS = {
  low: { label: 'Low', cls: 'bg-emerald-100 text-emerald-800' },
  moderate: { label: 'Moderate', cls: 'bg-yellow-100 text-yellow-800' },
  high: { label: 'High', cls: 'bg-orange-100 text-orange-800' },
  very_high: { label: 'Very high', cls: 'bg-red-100 text-red-800' },
};
const SPI_CLASSES = {
  extremely_dry: { label: 'Extremely dry', cls: 'bg-red-900 text-white' },
  severely_dry: { label: 'Severely dry', cls: 'bg-red-100 text-red-800' },
  moderately_dry: { label: 'Moderately dry', cls: 'bg-orange-100 text-orange-800' },
  near_normal: { label: 'Near normal', cls: 'bg-slate-100 text-slate-700' },
  moderately_wet: { label: 'Moderately wet', cls: 'bg-sky-100 text-sky-800' },
  very_wet: { label: 'Very wet', cls: 'bg-blue-100 text-blue-800' },
  extremely_wet: { label: 'Extremely wet', cls: 'bg-blue-900 text-white' },
};
const VCI_LABEL = {
  extreme: 'Extreme vegetation stress',
  severe: 'Severe vegetation stress',
  moderate: 'Moderate vegetation stress',
  mild: 'Mild vegetation stress',
  none: 'No vegetation stress',
};
const CDI = {
  drought_alert: { label: 'Drought alert', cls: 'bg-red-100 text-red-800', note: 'Rainfall deficit and vegetation stress at the same time.' },
  rainfall_deficit: { label: 'Rainfall deficit', cls: 'bg-orange-100 text-orange-800', note: 'Rainfall over recent months is well below normal.' },
  vegetation_stress: { label: 'Vegetation stress', cls: 'bg-yellow-100 text-yellow-800', note: 'Vegetation is poor for the season, and rainfall alone does not explain it.' },
  normal: { label: 'Normal', cls: 'bg-emerald-100 text-emerald-800', note: 'No drought signal from rainfall or vegetation.' },
  no_data: { label: 'No data', cls: 'bg-slate-100 text-slate-700', note: 'Not enough rainfall history to compute SPI for this month.' },
};

function Meter({ label, hint, value }) {
  return (
    <div className="mb-4">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums">{(value * 100).toFixed(0)}%</span>
      </div>
      <div className="mt-1 h-2 rounded bg-slate-200">
        <div className="h-2 rounded bg-emerald-600" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function CardHeader({ district, year, month, badge }) {
  return (
    <div className="flex items-start justify-between">
      <div>
        <h2 className="text-xl font-bold">{district}</h2>
        <p className="text-sm text-slate-500">{MONTH_NAMES[month - 1]} {year}</p>
      </div>
      <span className={`rounded-full px-3 py-1 text-sm font-semibold ${badge.cls}`}>{badge.label}</span>
    </div>
  );
}

function FloodCard({ current }) {
  const { district, year, month, result } = current;
  return (
    <div className="rounded-xl bg-white p-5 shadow">
      <CardHeader district={district} year={year} month={month} badge={FLOOD_CATS[result.anomalyCategory]} />
      <div className="mt-5">
        <Meter
          label="Unusual flooding this month"
          hint="Model score for how unusually flooded this month looks for this district (relative, not a probability)."
          value={result.anomalyProbability}
        />
        <Meter
          label="Structural flood-proneness"
          hint="Model score for how flood-prone this district is, judged from terrain and rainfall history (relative, not a probability)."
          value={result.susceptibilityProbability}
        />
      </div>
      <p
        className={`rounded-md px-3 py-2 text-sm ${
          result.inTrainingPeriod ? 'bg-amber-50 text-amber-800' : 'bg-sky-50 text-sky-800'
        }`}
      >
        {result.inTrainingPeriod
          ? 'This period was used to train the model, so the figure is optimistic. Treat it as a reconstruction.'
          : 'Before 2017 there are no satellite labels to verify this estimate. Use it to compare years, not as a fact.'}
      </p>
      <Explain key={result.analysis} analysisId={result.analysis} />
      <p className="mt-3 text-xs text-slate-500">
        Model {result.modelVersion}. Analytical estimate for decision support, not an official forecast or warning.
      </p>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between border-b border-slate-100 py-1.5 text-sm">
      <span className="text-slate-600">{label}</span>
      <span className="tabular-nums">{value == null ? 'n/a' : value.toFixed(2)}</span>
    </div>
  );
}

function DroughtCard({ current }) {
  const { district, year, month, result } = current;
  const d = result.drought;
  const cdi = CDI[d.cdi] ?? CDI.no_data;
  const spiClass = SPI_CLASSES[d.spi3Class];

  return (
    <div className="rounded-xl bg-white p-5 shadow">
      <CardHeader district={district} year={year} month={month} badge={cdi} />
      <p className="mt-2 text-sm text-slate-600">{cdi.note}</p>

      <div className="mt-5">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Rainfall (SPI)</h3>
          {spiClass && (
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${spiClass.cls}`}>{spiClass.label}</span>
          )}
        </div>
        <Row label="SPI-1 (this month)" value={d.spi1} />
        <Row label="SPI-3 (last 3 months)" value={d.spi3} />
        <Row label="SPI-6 (last 6 months)" value={d.spi6} />
        <p className="mt-1 text-xs text-slate-500">
          Below -1 is drier than normal, above +1 is wetter than normal.
        </p>
      </div>

      <div className="mt-5">
        <h3 className="mb-1 text-sm font-semibold">Vegetation (VCI)</h3>
        {d.vciAvailable && d.vci != null ? (
          <>
            <div className="flex justify-between text-sm">
              <span>{VCI_LABEL[d.vciClass] ?? ''}</span>
              <span className="tabular-nums">{d.vci.toFixed(0)} / 100</span>
            </div>
            <div className="mt-1 h-2 rounded bg-slate-200">
              <div className="h-2 rounded bg-emerald-600" style={{ width: `${Math.round(d.vci)}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">0 is the worst this district has looked in this month since 2000, 100 the best.</p>
          </>
        ) : (
          <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Vegetation data is not available for this month (monsoon cloud cover or too few clear pixels).
          </p>
        )}
      </div>

      <p className="mt-4 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-800">
        Computed directly from satellite rainfall (CHIRPS) and vegetation (MODIS) data, not from a trained model.
        SPI is calibrated on 2000-2023, and no drought records were used to validate the combined indicator.
      </p>
      <p className="mt-3 text-xs text-slate-500">
        Analytical indicator for decision support, not an official drought declaration.
      </p>
    </div>
  );
}

function ResultCard({ current }) {
  return current.hazard === 'drought' ? <DroughtCard current={current} /> : <FloodCard current={current} />;
}

export default function DashboardPage() {
  const [regions, setRegions] = useState([]);
  const [regionId, setRegionId] = useState('');
  const [hazard, setHazard] = useState('flood');
  const [year, setYear] = useState(2020);
  const [month, setMonth] = useState(7);
  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadHistory = () => api.analyses().then((d) => setHistory(d.analyses)).catch(() => {});

  useEffect(() => {
    api
      .regions()
      .then((d) => {
        setRegions(d.regions);
        setRegionId((d.regions.find((r) => r.name === 'Dibrugarh') ?? d.regions[0])?._id ?? '');
      })
      .catch((e) => setError(e.message));
    loadHistory();
  }, []);

  function changeHazard(h) {
    setHazard(h);
    if (h === 'flood' && !FLOOD_MONTHS.includes(month)) setMonth(7);
  }

  async function run(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { analysis, result } = await api.createAnalysis({ regionId, hazard, year, month });
      const district = regions.find((r) => r._id === regionId)?.name;
      setCurrent({ hazard: analysis.hazard, district, year: analysis.year, month: analysis.month, result });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      loadHistory();
    }
  }

  async function view(id) {
    setError('');
    try {
      const { analysis, result } = await api.results(id);
      setCurrent({
        hazard: analysis.hazard,
        district: analysis.region?.name,
        year: analysis.year,
        month: analysis.month,
        result,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  const months = hazard === 'flood' ? FLOOD_MONTHS : ALL_MONTHS;
  const field = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2';

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Risk analysis</h1>

      <div className="grid gap-6 md:grid-cols-[320px_1fr]">
        <form onSubmit={run} className="h-fit rounded-xl bg-white p-5 shadow">
          <label className="mb-3 block text-sm font-medium">
            Hazard
            <select className={field} value={hazard} onChange={(e) => changeHazard(e.target.value)}>
              <option value="flood">Flood</option>
              <option value="drought">Drought</option>
            </select>
          </label>
          <label className="mb-3 block text-sm font-medium">
            District
            <select className={field} value={regionId} onChange={(e) => setRegionId(e.target.value)}>
              {regions.map((r) => (
                <option key={r._id} value={r._id}>{r.name}</option>
              ))}
            </select>
          </label>
          <label className="mb-3 block text-sm font-medium">
            Year
            <select className={field} value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="mb-4 block text-sm font-medium">
            Month
            <select className={field} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {months.map((m) => <option key={m} value={m}>{MONTH_NAMES[m - 1]}</option>)}
            </select>
          </label>
          <button
            disabled={busy || !regionId}
            className="w-full rounded-md bg-emerald-700 py-2 font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? 'Analysing...' : 'Run analysis'}
          </button>
          {error && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </form>

        <div>
          {current ? (
            <ResultCard current={current} />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
              Choose a hazard, district and period, then run an analysis.
            </div>
          )}
        </div>
      </div>

      <h2 className="mb-2 mt-8 text-lg font-semibold">Your recent analyses</h2>
      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="px-4 py-2">Hazard</th>
              <th className="px-4 py-2">District</th>
              <th className="px-4 py-2">Period</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Run at</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {history.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-4 text-slate-500">Nothing yet.</td></tr>
            )}
            {history.map((a) => (
              <tr key={a._id} className="border-t border-slate-100">
                <td className="px-4 py-2 capitalize">{a.hazard}</td>
                <td className="px-4 py-2">{a.region?.name}</td>
                <td className="px-4 py-2">{MONTH_NAMES[a.month - 1]} {a.year}</td>
                <td className="px-4 py-2">{a.status}</td>
                <td className="px-4 py-2">{new Date(a.createdAt).toLocaleString()}</td>
                <td className="px-4 py-2">
                  {a.status === 'done' && (
                    <button onClick={() => view(a._id)} className="text-emerald-700 underline">View</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}