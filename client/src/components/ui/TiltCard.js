'use client';

import { useEffect, useRef } from 'react';
import { useMotionOk } from '@/lib/motion';

export default function TiltCard({ children, max = 5, className = '' }) {
  const el = useRef(null);
  const last = useRef(null);
  const idle = useRef(null);
  const ok = useMotionOk();

  const reset = () => {
    last.current = null;
    if (el.current) el.current.style.transform = '';
  };

  const move = (e) => {
    if (!ok || !el.current) return;
    const now = performance.now();
    const prev = last.current;
    last.current = { x: e.clientX, y: e.clientY, t: now };
    if (!prev) return;
    const dt = Math.max(now - prev.t, 8);
    const vx = (e.clientX - prev.x) / dt; // pixels per millisecond
    const vy = (e.clientY - prev.y) / dt;
    const clamp = (v) => Math.max(-max, Math.min(max, v));
    el.current.style.transform = `perspective(900px) rotateX(${clamp(-vy * 4)}deg) rotateY(${clamp(vx * 4)}deg)`;
    clearTimeout(idle.current);
    idle.current = setTimeout(reset, 90);
  };

  useEffect(() => () => clearTimeout(idle.current), []);

  return (
    <div
      ref={el}
      onPointerMove={move}
      onPointerLeave={reset}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}