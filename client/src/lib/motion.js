'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// true only for a mouse-like pointer, and only when the user has not asked for reduced motion
export function useMotionOk() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const sync = () => setOk(q.matches);
    sync();
    q.addEventListener('change', sync);
    return () => q.removeEventListener('change', sync);
  }, []);
  return ok;
}

// measures the active item so a highlight can glide to it
export function useGlide(activeKey) {
  const wrap = useRef(null);
  const nodes = useRef({});
  const [pill, setPill] = useState(null);

  const measure = useCallback(() => {
    const el = activeKey == null ? null : nodes.current[activeKey];
    setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [activeKey]);

  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    document.fonts?.ready?.then(measure);
    return () => ro.disconnect();
  }, [measure]);

  const ref = (key) => (el) => {
    if (el) nodes.current[key] = el;
  };
  return { wrap, ref, pill };
}