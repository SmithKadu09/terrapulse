'use client';

import { useEffect, useId, useRef, useState } from 'react';

const HEART =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

export default function HeartButton({ active, onToggle, label }) {
  const clip = 'heart' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [pop, setPop] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!active) return;
    setPop(true);
    const t = setTimeout(() => setPop(false), 400);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface hover:border-line-strong"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" className={`h-5 w-5 ${pop ? 'heart-pop' : ''}`} aria-hidden="true">
        <defs>
          <clipPath id={clip}>
            <path d={HEART} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clip})`}>
          <g style={{ transform: `translateY(${active ? 1 : 24}px)`, transition: 'transform 650ms cubic-bezier(.3,.9,.3,1)' }}>
            <path className="heart-wave" d="M0 3q3-3 6 0t6 0 6 0 6 0 6 0 6 0V30H0z" fill="#b42318" />
          </g>
        </g>
        <path d={HEART} fill="none" stroke={active ? '#b42318' : '#5a6671'} strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    </button>
  );
}