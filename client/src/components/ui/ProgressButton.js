'use client';

export default function ProgressButton({
  busy = false,
  progress = null, // 0..1, or null when the length of the wait is unknown
  busyLabel = 'Working...',
  children,
  className = '',
  ...rest
}) {
  const pct = progress == null ? 0 : Math.round(Math.max(0.04, Math.min(1, progress)) * 100);
  return (
    <button
      {...rest}
      disabled={busy || rest.disabled}
      aria-busy={busy}
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-md px-5 py-2.5 text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed ${
        busy ? 'bg-brand-tint text-brand-ink' : 'bg-brand text-white hover:bg-brand-ink disabled:opacity-50'
      } ${className}`}
    >
      {busy &&
        (progress == null ? (
          <span aria-hidden="true" className="indeterminate absolute inset-y-0 left-0 w-2/5 bg-brand/20" />
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 bg-brand/25"
            style={{ width: `${pct}%`, transition: 'width 700ms ease-out' }}
          />
        ))}
      <span className="relative">{busy ? busyLabel : children}</span>
    </button>
  );
}