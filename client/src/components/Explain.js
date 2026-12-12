'use client';

import { useState } from 'react';
import { api } from '@/services/api';

const pct = (p) => `${Math.round(p * 100)}%`;
const points = (v) => `${v >= 0 ? '+' : '-'}${Math.abs(v * 100).toFixed(1)} points`;

function Row({ c, max }) {
  const up = c.shap >= 0;
  const width = (Math.abs(c.shap) / max) * 50;
  return (
    <div className="mb-3">
      <div className="flex justify-between gap-2 text-xs">
        <span>{c.label}</span>
        <span className="shrink-0 text-slate-500">{c.display}</span>
      </div>
      <div className="relative mt-1 h-3 rounded bg-slate-100">
        <div className="absolute left-1/2 top-0 h-3 w-px bg-slate-400" />
        <div
          className={`absolute top-0 h-3 rounded ${up ? 'bg-red-400' : 'bg-emerald-500'}`}
          style={{ width: `${width}%`, [up ? 'left' : 'right']: '50%' }}
        />
      </div>
      <p className="text-right text-xs tabular-nums text-slate-500">{points(c.shap)}</p>
    </div>
  );
}

export default function Explain({ analysisId }) {
  const [target, setTarget] = useState('anomaly');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  async function load(t) {
    setLoading(true);
    setError('');
    try {
      setData(await api.explanation(analysisId, t));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && !data) load(target);
  }

  function pick(t) {
    setTarget(t);
    load(t);
  }

  const max = data ? Math.max(...data.contributions.map((c) => Math.abs(c.shap)), 0.001) : 1;
  const tab = (t) =>
    `rounded-md px-3 py-1 text-xs ${target === t ? 'bg-emerald-700 text-white' : 'border border-slate-300 text-slate-600'}`;

  return (
    <div className="mt-4 rounded-lg border border-slate-200">
      <button onClick={toggle} className="flex w-full items-center justify-between px-4 py-2 text-left text-sm font-medium">
        Why this result?
        <span className="text-slate-400">{open ? '-' : '+'}</span>
      </button>

      {open && (
        <div className="border-t border-slate-200 px-4 py-3">
          <div className="mb-3 flex gap-2">
            <button className={tab('anomaly')} onClick={() => pick('anomaly')}>Unusual flooding</button>
            <button className={tab('susceptibility')} onClick={() => pick('susceptibility')}>Flood-proneness</button>
          </div>

          {loading && <p className="text-sm text-slate-500">Working it out...</p>}
          {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          {data && !loading && (
            <>
              <p className="mb-3 text-sm text-slate-600">
                A typical month scores <strong>{pct(data.baseValue)}</strong>. For this district and month the model
                gives <strong>{pct(data.probability)}</strong>. The inputs below moved it:
              </p>
              <p className="mb-2 text-xs text-slate-500">
                <span className="mr-3"><span className="mr-1 inline-block h-2 w-3 rounded bg-red-400" />raises the estimate</span>
                <span><span className="mr-1 inline-block h-2 w-3 rounded bg-emerald-500" />lowers it</span>
              </p>
              {data.contributions.map((c) => <Row key={c.feature} c={c} max={max} />)}
              {data.otherCount > 0 && (
                <p className="text-xs text-slate-500">
                  {data.otherCount} smaller inputs together: {points(data.otherShap)}
                </p>
              )}
              <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
                This shows how the model combined its inputs, not what physically caused a flood. Related inputs
                (this month&apos;s rain, 3-month rain, rain since June) share credit, so read the pattern, not each bar.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}