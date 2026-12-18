'use client';

import { useId, useState } from 'react';

export default function Toggle({ checked, onChange, label, hint, disabled = false }) {
  const id = useId();
  const [down, setDown] = useState(false);
  const w = down ? 24 : 18;
  const h = down ? 15 : 18;
  const left = checked ? 42 - 2 - w : 2; // the track is 42px wide inside its border

  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        onPointerDown={() => setDown(true)}
        onPointerUp={() => setDown(false)}
        onPointerLeave={() => setDown(false)}
        onPointerCancel={() => setDown(false)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors duration-200 disabled:opacity-50 ${
          checked ? 'border-brand bg-brand' : 'border-line-strong bg-line'
        }`}
      >
        <span
          aria-hidden="true"
          className="absolute top-1/2 rounded-full bg-white"
          style={{
            width: w,
            height: h,
            left,
            transform: 'translateY(-50%)',
            transition: 'left 240ms cubic-bezier(.3,1.5,.5,1), width 140ms ease-out, height 140ms ease-out',
          }}
        />
      </button>
      <div>
        <p id={id} className="text-sm font-medium">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}