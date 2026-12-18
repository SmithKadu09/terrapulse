'use client';

import { useEffect, useState } from 'react';

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`skeleton rounded ${className}`} />;
}

export default function Handoff({ ready, skeleton, children, className = '' }) {
  const [gone, setGone] = useState(ready);

  useEffect(() => {
    if (!ready) {
      setGone(false);
      return;
    }
    const t = setTimeout(() => setGone(true), 280);
    return () => clearTimeout(t);
  }, [ready]);

  return (
    <div className={`grid ${className}`}>
      {!gone && (
        <div
          aria-hidden="true"
          className="pointer-events-none col-start-1 row-start-1 transition-opacity duration-200"
          style={{ opacity: ready ? 0 : 1 }}
        >
          {skeleton}
        </div>
      )}
      <div
        aria-busy={!ready}
        inert={!ready}
        className="col-start-1 row-start-1 transition-opacity duration-300"
        style={{ opacity: ready ? 1 : 0 }}
      >
        {children}
      </div>
    </div>
  );
}