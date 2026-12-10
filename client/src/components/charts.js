// Small dependency-free SVG charts.
const W = 720;
const H = 240;
const M = { l: 44, r: 12, t: 12, b: 28 };
const IW = W - M.l - M.r;
const IH = H - M.t - M.b;

function Frame({ yMin, yMax, ticks, fmt, labels, children }) {
  const y = (v) => M.t + IH - ((v - yMin) / (yMax - yMin)) * IH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="#e2e8f0" />
          <text x={M.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#64748b">{fmt(t)}</text>
        </g>
      ))}
      {children(y)}
      {labels.map((l) => (
        <text key={l.i} x={l.x} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748b">{l.text}</text>
      ))}
    </svg>
  );
}

function RefLines({ refs, y }) {
  return refs.map((r) => (
    <line key={r.value} x1={M.l} x2={W - M.r} y1={y(r.value)} y2={y(r.value)}
      stroke={r.color} strokeDasharray="4 3" strokeWidth="1" />
  ));
}

// one bar per year, values 0..1
export function YearBars({ data }) {
  const n = data.length;
  if (!n) return null;
  const bw = IW / n;
  const step = Math.ceil(n / 12);
  const labels = data
    .map((d, i) => ({ i, text: d.label, x: M.l + (i + 0.5) * bw }))
    .filter((l) => l.i % step === 0);

  return (
    <Frame yMin={0} yMax={1} ticks={[0, 0.25, 0.5, 0.75, 1]} fmt={(t) => `${t * 100}%`} labels={labels}>
      {(y) =>
        data.map((d, i) => (
          <rect key={d.label} x={M.l + i * bw + bw * 0.15} y={y(d.value)} width={bw * 0.7}
            height={Math.max(0, y(0) - y(d.value))} fill={d.color} rx="2">
            <title>{d.tip}</title>
          </rect>
        ))
      }
    </Frame>
  );
}

// one bar per month, positive up and negative down (SPI)
export function MonthlyBars({ data, yMin, yMax, ticks, refs = [] }) {
  const n = data.length;
  if (!n) return null;
  const bw = IW / n;
  const labels = data
    .map((d, i) => ({ i, text: d.label, x: M.l + (i + 0.5) * bw }))
    .filter((l) => l.text);

  return (
    <Frame yMin={yMin} yMax={yMax} ticks={ticks} fmt={(t) => String(t)} labels={labels}>
      {(y) => (
        <>
          <RefLines refs={refs} y={y} />
          <line x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} stroke="#94a3b8" />
          {data.map((d, i) => {
            if (d.value == null) return null;
            const v = Math.max(yMin, Math.min(yMax, d.value));
            const top = Math.min(y(v), y(0));
            return (
              <rect key={i} x={M.l + i * bw} y={top} width={Math.max(bw - 0.4, 0.8)}
                height={Math.abs(y(v) - y(0))} fill={d.value >= 0 ? '#3b82f6' : '#dc2626'}>
                <title>{d.tip}</title>
              </rect>
            );
          })}
        </>
      )}
    </Frame>
  );
}

// monthly line that breaks where values are missing (VCI)
export function LineSeries({ data, yMin, yMax, ticks, refs = [], color = '#059669' }) {
  const n = data.length;
  if (!n) return null;
  const step = IW / n;
  const labels = data
    .map((d, i) => ({ i, text: d.label, x: M.l + (i + 0.5) * step }))
    .filter((l) => l.text);

  return (
    <Frame yMin={yMin} yMax={yMax} ticks={ticks} fmt={(t) => String(t)} labels={labels}>
      {(y) => {
        const segs = [];
        let cur = [];
        data.forEach((d, i) => {
          if (d.value == null) {
            if (cur.length) segs.push(cur);
            cur = [];
          } else {
            cur.push([M.l + (i + 0.5) * step, y(d.value)]);
          }
        });
        if (cur.length) segs.push(cur);

        return (
          <>
            <RefLines refs={refs} y={y} />
            {segs.map((s, k) => (
              <polyline key={k} points={s.map((p) => p.join(',')).join(' ')}
                fill="none" stroke={color} strokeWidth="1.5" />
            ))}
            {data.map((d, i) =>
              d.value == null ? null : (
                <circle key={i} cx={M.l + (i + 0.5) * step} cy={y(d.value)} r="2" fill={color}>
                  <title>{d.tip}</title>
                </circle>
              )
            )}
          </>
        );
      }}
    </Frame>
  );
}