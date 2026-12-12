'use client';

import { useEffect, useMemo, useState } from 'react';
import HazardMap from '@/components/HazardMapLoader';
import {
  FLOOD_BANDS, SPI_BANDS, VCI_BANDS, NO_DATA, floodColor, spiColor, vciColor,
} from '@/lib/bands';
import { esc, pct } from '@/lib/format';
import { api } from '@/services/api';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const FLOOD_MONTHS = [6, 7, 8, 9];
const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const YEARS = Array.from({ length: 24 }, (_, i) => 2023 - i);

const LAYERS = {
  flood: { anomaly: 'Unusual flooding this month', susceptibility: 'Structural flood-proneness' },
  drought: { spi3: 'Rainfall deficit (SPI-3)', vci: 'Vegetation condition (VCI)' },
};
const COLOR = {
  anomaly: (r) => floodColor(r.anomaly),
  susceptibility: (r) => floodColor(r.susceptibility),
  spi3: (r) => spiColor(r.spi3),
  vci: (r) => (r.vciAvailable ? vciColor(r.vci) : NO_DATA),
};
const LEGEND = {
  anomaly: { title: 'Model score', bands: FLOOD_BANDS },
  susceptibility: { title: 'Model score', bands: FLOOD_BANDS },
  spi3: { title: 'SPI-3 (negative = drier than normal)', bands: SPI_BANDS },
  vci: { title: 'VCI (0 = worst on record, 100 = best)', bands: VCI_BANDS },
};
const RANK_TITLE = {
  anomaly: 'Highest unusual-flooding probability',
  susceptibility: 'Most flood-prone',
  spi3: 'Driest (lowest SPI-3)',
  vci: 'Lowest vegetation condition',
};

const num = (v, d = 2) => (v == null ? 'n/a' : v.toFixed(d));

function tooltipFor(hazard, row, name) {
  const n = esc(name);
  if (!row) return n;
  if (hazard === 'flood') {
    return `<strong>${n}</strong><br/>Unusual flooding: ${pct(row.anomaly)}<br/>Flood-proneness: ${pct(row.susceptibility)}`;
  }
  return `<strong>${n}</strong><br/>SPI-3: ${num(row.spi3)}<br/>SPI-1: ${num(row.spi1)}<br/>VCI: ${row.vciAvailable ? num(row.vci, 0) : 'unavailable'}`;
}

export default function MapPage() {
  const [geojson, setGeojson] = useState(null);
  const [hazard, setHazard] = useState('flood');
  const [layer, setLayer] = useState('anomaly');
  const [year, setYear] = useState(2020);
  const [month, setMonth] = useState(7);
  const [rows, setRows] = useState(null); // { hazard, year, month, byId }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.regionsGeoJSON().then(setGeojson).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const fetcher = hazard === 'flood' ? api.floodMap : api.droughtMap;
    fetcher(year, month)
      .then((d) => {
        if (cancelled) return;
        const byId = {};
        for (const r of d.data) {
          if (!r.regionId) continue;
          byId[r.regionId] =
            hazard === 'flood'
              ? { district: r.district, anomaly: r.anomalyProbability, susceptibility: r.susceptibilityProbability }
              : { district: r.district, spi1: r.spi1, spi3: r.spi3, spi6: r.spi6, vci: r.vci, vciAvailable: r.vciAvailable };
        }
        setRows({ hazard, year: d.year, month: d.month, byId });
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [hazard, year, month]);

  function changeHazard(h) {
    setHazard(h);
    setLayer(h === 'flood' ? 'anomaly' : 'spi3');
    if (h === 'flood' && !FLOOD_MONTHS.includes(month)) setMonth(7);
  }

  const ranking = useMemo(() => {
    if (!rows || rows.hazard !== hazard) return [];
    const list = Object.values(rows.byId);
    if (layer === 'anomaly' || layer === 'susceptibility') {
      return list.sort((a, b) => b[layer] - a[layer]).slice(0, 6)
        .map((r) => ({ district: r.district, text: `${Math.round(r[layer] * 100)}%` }));
    }
    if (layer === 'spi3') {
      return list.filter((r) => r.spi3 != null).sort((a, b) => a.spi3 - b.spi3).slice(0, 6)
        .map((r) => ({ district: r.district, text: r.spi3.toFixed(2) }));
    }
    return list.filter((r) => r.vciAvailable).sort((a, b) => a.vci - b.vci).slice(0, 6)
      .map((r) => ({ district: r.district, text: r.vci.toFixed(0) }));
  }, [rows, layer, hazard]);

  const banner =
    hazard === 'flood'
      ? year >= 2017
        ? { cls: 'bg-amber-50 text-amber-800', text: 'This period was used to train the model, so the colours are optimistic. Treat the map as a reconstruction.' }
        : { cls: 'bg-sky-50 text-sky-800', text: 'Before 2017 there are no satellite labels to verify these estimates. Use the map to compare years, not as fact.' }
      : { cls: 'bg-sky-50 text-sky-800', text: 'Drought layers are computed directly from satellite rainfall (CHIRPS) and vegetation (MODIS) data, not from a trained model. VCI is unavailable in grey districts, mainly June-August because of monsoon cloud.' };

  const months = hazard === 'flood' ? FLOOD_MONTHS : ALL_MONTHS;
  const field = 'mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2';
  const legend = LEGEND[layer];
  const ready = geojson && rows && rows.hazard === hazard;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Risk map</h1>
        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
          {['flood', 'drought'].map((h) => (
            <button
              key={h}
              onClick={() => changeHazard(h)}
              className={`rounded-md px-4 py-1.5 capitalize ${
                hazard === h ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {h}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <div className="rounded-xl bg-white p-5 shadow">
            <label className="mb-3 block text-sm font-medium">
              Year
              <select className={field} value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label className="mb-3 block text-sm font-medium">
              Month
              <select className={field} value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {months.map((m) => <option key={m} value={m}>{MONTH_NAMES[m - 1]}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium">
              Show
              <select className={field} value={layer} onChange={(e) => setLayer(e.target.value)}>
                {Object.entries(LAYERS[hazard]).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
            {error && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          </div>

          <div className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-2 text-sm font-semibold">{legend.title}</h2>
            {legend.bands.map((b) => (
              <div key={b.label} className="mb-1 flex items-center gap-2 text-sm">
                <span className="inline-block h-4 w-6 shrink-0 rounded border border-slate-200" style={{ background: b.color }} />
                {b.label}
              </div>
            ))}
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-block h-4 w-6 shrink-0 rounded" style={{ background: NO_DATA }} />
              no data
            </div>
          </div>

          <div className="rounded-xl bg-white p-5 shadow">
            <h2 className="mb-2 text-sm font-semibold">{RANK_TITLE[layer]}</h2>
            {ranking.length === 0 && (
              <p className="text-sm text-slate-500">{loading ? 'Loading...' : 'No data for this month.'}</p>
            )}
            <ol className="space-y-1 text-sm">
              {ranking.map((r) => (
                <li key={r.district} className="flex justify-between">
                  <span>{r.district}</span>
                  <span className="tabular-nums text-slate-600">{r.text}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div>
          {ready ? (
            <HazardMap
              key={`${rows.hazard}-${rows.year}-${rows.month}-${layer}`}
              geojson={geojson}
              values={rows.byId}
              colorOf={COLOR[layer]}
              tooltipOf={(row, name) => tooltipFor(hazard, row, name)}
            />
          ) : (
            <div className="flex h-[560px] items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              {error ? 'Could not load the map data.' : 'Loading...'}
            </div>
          )}

          <p className={`mt-3 rounded-md px-3 py-2 text-sm ${banner.cls}`}>{banner.text}</p>
          <p className="mt-2 text-xs text-slate-500">
            Analytical estimates for decision support, not an official forecast, warning or drought declaration.
          </p>
        </div>
      </div>
    </div>
  );
}