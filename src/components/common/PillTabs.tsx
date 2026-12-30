import React, { useEffect, useId, useRef } from 'react';
import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';

export interface PillTab<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
}

interface PillTabsProps<T extends string> {
  tabs: PillTab<T>[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}

/** Tab strip with a sliding highlight. Swipes sideways on phones and keeps the active tab in view. */
export function PillTabs<T extends string>({ tabs, value, onChange, label }: PillTabsProps<T>) {
  const id = useId();
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (rail && active) rail.scrollTo({ left: active.offsetLeft - (rail.clientWidth - active.clientWidth) / 2, behavior: 'smooth' });
  }, [value]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(tabs.findIndex((t) => t.id === value) + step + tabs.length) % tabs.length];
    onChange(next.id);
    railRef.current?.querySelector<HTMLElement>(`#tab-btn-${next.id}`)?.focus({ preventScroll: true });
  };

  return (
    <div ref={railRef} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="ft-rail relative flex w-fit max-w-full rounded-full bg-slate-100 p-1">
      {tabs.map(({ id: tabId, label: text, icon: Icon }) => {
        const active = tabId === value;
        return (
          <button
            key={tabId}
            id={`tab-btn-${tabId}`}
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tabId)}
            className={`relative flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm transition-colors ${
              active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`pill-${id}`}
                className="absolute inset-0 rounded-full bg-emerald-600"
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              />
            )}
            {Icon && <Icon className="relative size-4" />}
            <span className="relative">{text}</span>
          </button>
        );
      })}
    </div>
  );
}
