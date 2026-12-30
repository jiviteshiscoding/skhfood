import React from 'react';
import { CountUp } from '../common/CountUp';

export interface WorkspaceStat {
  label: string;
  /** null when the database has nothing to work it out from. */
  value: number | null;
  suffix?: string;
  decimals?: number;
}

interface WorkspaceHeaderProps {
  title: string;
  subtitle: string;
  stats: WorkspaceStat[];
  children?: React.ReactNode;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({ title, subtitle, stats, children }) => (
  <header className="ft-sky rounded-[1.75rem] p-5 sm:p-9">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
      <div>
        <h1 className="text-3xl font-normal leading-[1.08] tracking-[-0.035em] sm:text-5xl">{title}</h1>
        <p className="mt-2 text-slate-700">{subtitle}</p>
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </div>
    <dl className="mt-8 flex flex-wrap gap-x-12 gap-y-5 sm:mt-12">
      {stats.map(({ label, value, suffix, decimals }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm text-slate-700">{label}</dt>
          <dd className="text-4xl font-light tracking-[-0.05em] sm:text-5xl">
            {value == null ? '–' : <CountUp value={value} decimals={decimals} />}
            {value != null && suffix && <span className="ml-0.5 text-lg tracking-normal">{suffix}</span>}
          </dd>
        </div>
      ))}
    </dl>
  </header>
);

export const headerButton =
  'flex h-12 items-center gap-2 rounded-full bg-emerald-600 px-6 text-sm font-medium text-white transition-colors hover:bg-emerald-700';
export const headerButtonQuiet =
  'flex h-12 items-center gap-2 rounded-full bg-white/80 px-6 text-sm font-medium transition-colors hover:bg-white disabled:opacity-60';

export const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
