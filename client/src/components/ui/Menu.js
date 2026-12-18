'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';

const PLACE = {
  'down-right': 'origin-top-right right-0 top-full mt-2',
  'down-left': 'origin-top-left left-0 top-full mt-2',
  'up-right': 'origin-bottom-right right-0 bottom-full mb-2',
  'up-left': 'origin-bottom-left left-0 bottom-full mb-2',
};

export default function Menu({ trigger, items, header, label, placement = 'down-right' }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const btn = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const esc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  function arrows(e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = [...root.current.querySelectorAll('[role="menuitem"]')];
    const i = list.indexOf(document.activeElement);
    const next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[next]?.focus();
  }

  const item = 'block w-full px-3 py-2 text-left text-sm hover:bg-paper focus:bg-paper focus:outline-none';

  return (
    <div ref={root} className="relative">
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md p-1 hover:bg-brand-tint"
      >
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          onKeyDown={arrows}
          className={`menu-pop absolute z-50 min-w-56 rounded-md border border-line bg-surface py-1 ${PLACE[placement]}`}
        >
          {header && <div className="mb-1 border-b border-line px-3 py-2">{header}</div>}
          {items.map((it) =>
            it.href ? (
              <Link key={it.label} href={it.href} role="menuitem" onClick={() => setOpen(false)} className={item}>
                {it.label}
              </Link>
            ) : (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
                className={item}
              >
                {it.label}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}