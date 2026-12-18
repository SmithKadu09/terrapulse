'use client';

import { useEffect, useRef, useState } from 'react';

export default function HoldButton({
  onConfirm,
  children,
  holdLabel = 'Keep holding...',
  duration = 900,
  disabled = false,
  title = 'Press and hold to confirm',
  className = '',
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);

  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      onConfirm();
    }, duration);
  };
  const stop = () => {
    clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative select-none overflow-hidden rounded-md border border-bad/40 px-3 py-1.5 text-sm font-medium text-bad disabled:opacity-50 ${className}`}
      style={{ touchAction: 'manipulation' }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 origin-left bg-bad-bg"
        style={{
          transform: holding ? 'scaleX(1)' : 'scaleX(0)',
          transition: holding ? `transform ${duration}ms linear` : 'transform 180ms ease-out',
        }}
      />
      <span className="relative">{holding ? holdLabel : children}</span>
    </button>
  );
}