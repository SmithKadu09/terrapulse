'use client';

import { useGlide } from '@/lib/motion';

const EASE = 'cubic-bezier(.3,.9,.3,1)';

export default function Segmented({ options, value, onChange, label, className = '' }) {
  const { wrap, ref, pill } = useGlide(value);

  function onKeyDown(e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const step = e.key === 'ArrowRight' ? 1 : options.length - 1;
    onChange(options[(i + step) % options.length].value);
  }

  return (
    <div
      ref={wrap}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`relative inline-flex rounded-md border border-line bg-surface p-0.5 ${className}`}
    >
      {pill && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0.5 left-0 top-0.5 rounded bg-brand"
          style={{ width: pill.w, transform: `translateX(${pill.x}px)`, transition: `transform 320ms ${EASE}, width 320ms ${EASE}` }}
        />
      )}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={ref(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`relative z-10 rounded px-3.5 py-1.5 text-sm font-medium transition-colors duration-200 ${
              on ? 'text-white' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}