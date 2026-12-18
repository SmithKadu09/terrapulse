'use client';

import { useId, useMemo, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';

export default function SearchExpand({ items, onSelect, placeholder = 'Find a district', label = 'Search' }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [cursor, setCursor] = useState(0);
  const input = useRef(null);
  const listId = useId();

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? items.filter((i) => i.label.toLowerCase().includes(s)) : items).slice(0, 8);
  }, [items, q]);

  const openIt = () => {
    setOpen(true);
    requestAnimationFrame(() => input.current?.focus());
  };
  const closeIt = () => {
    setOpen(false);
    setQ('');
    setCursor(0);
  };
  const pick = (item) => {
    onSelect(item);
    closeIt();
  };

  function onKeyDown(e) {
    if (e.key === 'Escape') return closeIt();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter' && results[cursor]) {
      e.preventDefault();
      pick(results[cursor]);
    }
  }

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && closeIt()}>
      <div
        className={`flex items-center overflow-hidden rounded-md border border-line bg-surface transition-[width] duration-300 ease-out ${
          open ? 'w-64 max-w-[70vw]' : 'w-10'
        }`}
      >
        <button
          type="button"
          aria-label={label}
          aria-expanded={open}
          onClick={open ? closeIt : openIt}
          className="flex h-10 w-10 shrink-0 items-center justify-center text-ink-2"
        >
          <Icon name="search" />
        </button>
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setCursor(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          tabIndex={open ? 0 : -1}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && results[cursor] ? `${listId}-${cursor}` : undefined}
          aria-label={label}
          className="min-w-0 flex-1 bg-transparent pr-3 text-sm outline-none placeholder:text-muted"
        />
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          onMouseDown={(e) => e.preventDefault()}
          className="menu-pop absolute left-0 top-full z-40 mt-1 max-h-72 w-64 max-w-[70vw] origin-top-left overflow-auto rounded-md border border-line bg-surface py-1"
        >
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted">No match</li>}
          {results.map((r, i) => (
            <li
              key={r.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === cursor}
              onMouseEnter={() => setCursor(i)}
              onClick={() => pick(r)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === cursor ? 'bg-brand-tint' : ''}`}
            >
              {r.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}