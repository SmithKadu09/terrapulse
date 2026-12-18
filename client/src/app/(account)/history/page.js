'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/services/api';
import { YearBars, MonthlyBars, LineSeries } from '@/components/charts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEARS = Array.from({ length: 24 }, (_, i) => 2000 + i);
const pct = (p) => `${Math.round(p * 100)}%`;
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const f2 = (v) => (v == null ? 'n/a' : v.toFixed(2));

function Card({ title, caption, children }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow">
      <h2 className="font-semibold">{title}</h2>
      {caption && <p className="mb-3 text-sm text-slate-500">{caption}</p>}
      {children}
    </div>
  );
}

function Stat({ label, value, note }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  );
}

function Swatch({ color, text }) {
  return (
    <span className="mr-4 inline-flex items-center gap-1 text-xs text-slate-600">
      <span className="inline-block h-3 w-3 rounded-sm" style={{ background: color }} />
      {text}
    </span>
  );
}

export default function HistoryPage() {
  const [regions, setRegions] = useState([]);
  const [regionId, setRegionId] = useState('');
  const [from, setFrom] = useState(2000);
  const [to, setTo] = useState(2023);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .regions()
      .then((d) => {
        setRegions(d.regions);
        setRegionId((d.regions.find((r) => r.name === 'Dibrugarh') ?? d.regions[0])?._id ?? '');
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!regionId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .history(regionId)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [regionId]);

  const span = to - from + 1;
  const labelStep = Math.max(1, Math.ceil(span / 8));

  const floodBars = useMemo(() => {
    if (!data) return [];
    const byYear = {};
    for (const r of data.flood) {
      if (r.year >= from && r.year <= to) (byYear[r.year] ||= []).push(r);
    }
    return Object.entries(byYear).map(([year, rs]) => {
      const mean = avg(rs.map((r) => r.anomalyProbability));
      const peak = rs.reduce((a, b) => (b.anomalyProbability > a.anomalyProbability ? b : a));
      const inTrain = rs[0].inTrainingPeriod;
      return {
        label: year,
        value: mean,
        color: inTrain ? '#059669' : '#38bdf8',
        tip: `${year}: mean ${pct(mean)} over Jun-Sep, peak ${pct(peak.anomalyProbability)} in ${MONTHS[peak.month - 1]}${
          inTrain ? ' (period used to train the model)' : ' (no satellite labels to verify)'
        }`,
      };
    });
  }, [data, from, to]);

  const drought = useMemo(() => {
    if (!data) return [];
    return data.drought.filter((r) => r.year >= from && r.year <= to);
  }, [data, from, to]);

  const label = (r) => (r.month === 1 && (r.year - from) % labelStep === 0 ? String(r.year) : undefined);

  const spiBars = useMemo(
    () =>
      drought.map((r) => ({
        value: r.spi3,
        label: label(r),
        tip: `${MONTHS[r.month - 1]} ${r.year}: SPI-3 ${f2(r.spi3)}${r.spi3Class ? ` (${r.spi3Class.replace('_', ' ')})` : ''}`,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drought, from, labelStep]
  );

  const vciLine = useMemo(
    () =>
      drought.map((r) => ({
        value: r.vciAvailable ? r.vci : null,
        label: label(r),
        tip: `${MONTHS[r.month - 1]} ${r.year}: VCI ${r.vciAvailable ? r.vci.toFixed(0) : 'n/a'}`,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [drought, from, labelStep]
  );

  const stats = useMemo(() => {
    const spi = drought.filter((r) => r.spi3 != null);
    const dry = spi.filter((r) => r.spi3 <= -1).length;
    const alerts = drought.filter((r) => r.cdi === 'drought_alert').length;
    const jja = drought.filter((r) => r.month === 8 && r.spi3 != null);
    const driest = jja.length ? jja.reduce((a, b) => (b.spi3 < a.spi3 ? b : a)) : null;
    const topFlood = floodBars.length ? floodBars.reduce((a, b) => (b.value > a.value ? b : a)) : null;
    return { spi: spi.length, dry, alerts, driest, topFlood };
  }, [drought, floodBars]);

  const field = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2';
  const name = data?.region?.name;

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">History</h1>

      <div className="mb-6 grid gap-4 rounded-xl bg-white p-5 shadow sm:grid-cols-3">
        <label className="block text-sm font-medium">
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
        {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-3">{error}</p>}
      </div>

      {loading && !data && <p className="text-slate-500">Loading...</p>}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Highest flood-risk year" value={stats.topFlood ? stats.topFlood.label : 'n/a'}
              note={stats.topFlood ? `mean ${pct(stats.topFlood.value)} over Jun-Sep` : ''} />
            <Stat label="Driest monsoon (SPI-3 Jun-Aug)" value={stats.driest ? stats.driest.year : 'n/a'}
              note={stats.driest ? `SPI-3 ${f2(stats.driest.spi3)}` : ''} />
            <Stat label="Months drier than normal" value={`${stats.dry} of ${stats.spi}`} note="SPI-3 at or below -1" />
            <Stat label="Drought alerts" value={stats.alerts} note="rainfall deficit and vegetation stress together" />
          </div>

          <Card
            title={`Flood: unusual-flooding probability, ${name}`}
            caption="Mean estimated probability over June-September for each year. Hover a bar for details."
          >
            <YearBars data={floodBars} />
            <div className="mt-2">
              <Swatch color="#38bdf8" text="2000-2016: model estimate, no satellite labels to verify" />
              <Swatch color="#059669" text="2017-2023: period used to train the model (optimistic)" />
            </div>
          </Card>

          <Card
            title={`Drought: rainfall (SPI-3), ${name}`}
            caption="Blue is wetter than normal, red is drier. Dashed lines mark -1 and +1."
          >
            <MonthlyBars data={spiBars} yMin={-3} yMax={3} ticks={[-3, -2, -1, 0, 1, 2, 3]}
              refs={[{ value: 1, color: '#94a3b8' }, { value: -1, color: '#94a3b8' }]} />
          </Card>

          <Card
            title={`Drought: vegetation condition (VCI), ${name}`}
            caption="0 is the worst this district has looked in that month since 2000, 100 the best. Gaps are monsoon months with too much cloud. The dashed line at 30 marks vegetation stress."
          >
            <LineSeries data={vciLine} yMin={0} yMax={100} ticks={[0, 25, 50, 75, 100]}
              refs={[{ value: 30, color: '#dc2626' }]} />
          </Card>

          <p className="text-xs text-slate-500">
            Flood values are model estimates. Drought values are computed directly from CHIRPS rainfall and
            MODIS vegetation data, not from a trained model. Analytical estimates for decision support, not
            official forecasts, warnings or drought declarations.
          </p>
        </div>
      )}
    </div>
  );
}