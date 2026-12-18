'use client';

import { useRef } from 'react';
import { useMotionOk } from '@/lib/motion';

export default function Magnetic({ children, strength = 0.28, className = '' }) {
  const zone = useRef(null);
  const inner = useRef(null);
  const ok = useMotionOk();

  const move = (e) => {
    if (!ok || !zone.current || !inner.current) return;
    const r = zone.current.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) * strength;
    const y = (e.clientY - (r.top + r.height / 2)) * strength;
    inner.current.style.transform = `translate(${x}px, ${y}px)`;
  };
  const leave = () => {
    if (inner.current) inner.current.style.transform = '';
  };

  return (
    <span ref={zone} onPointerMove={move} onPointerLeave={leave} className="-m-4 inline-block p-4">
      <span ref={inner} className={`inline-block transition-transform duration-200 ease-out ${className}`}>
        {children}
      </span>
    </span>
  );
}