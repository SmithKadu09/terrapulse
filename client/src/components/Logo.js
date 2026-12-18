export function Mark({ className = 'h-8 w-8', invert = false }) {
  const bg = invert ? '#f5f3ee' : '#0b4f6c';
  const fg = invert ? '#0b4f6c' : '#f5f3ee';
  return (
    <svg viewBox="0 0 64 64" width="32" height="32" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="12" fill={bg} />
      <path d="M10 38c7-9 15 9 22 0s15-9 22 0" fill="none" stroke={fg} strokeWidth="5" strokeLinecap="round" />
      <path d="M10 24c7-9 15 9 22 0s15-9 22 0" fill="none" stroke={fg} strokeOpacity=".55" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ className = '', invert = false }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Mark invert={invert} />
      <span className="font-serif text-[19px] font-semibold leading-none tracking-tight">Surakshit Assam</span>
    </span>
  );
}