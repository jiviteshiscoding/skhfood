import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useBackendState } from '../../lib/backendState';
import { FarmTracerLogo } from '../brand/FarmTracerLogo';

const DEMOS = [
  { id: 'BIS-2026-092', name: 'Whole wheat biscuits' },
  { id: 'WHT-MH-2026-001', name: 'Raw Sharbati wheat' },
  { id: 'ORG-APL-2026-044', name: 'Himachal cold apples' },
  { id: 'MILK-PUN-2026-809', name: 'Dairy with expiry warning' },
];

const STATUS = {
  connecting: { dot: 'bg-slate-400', text: 'Database: not checked yet' },
  live: { dot: 'bg-emerald-600', text: 'Live from the database' },
  unreachable: { dot: 'bg-amber-600', text: "Database can't be reached. Showing saved copies" },
};

const LedgerStatus: React.FC = () => {
  const { dot, text } = STATUS[useBackendState()];
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
      <span className={`size-2 rounded-full ${dot}`} />
      {text}
    </p>
  );
};

export const Footer: React.FC<{ onSelectBatch: (id: string) => void }> = ({ onSelectBatch }) => (
  <footer className="mx-auto w-full max-w-[84rem] px-3 pb-28 pt-6 sm:px-5 lg:pb-6">
    <div className="grid gap-8 border-t border-slate-300/70 px-1 pt-8 sm:px-3 md:grid-cols-[1.3fr_1fr]">
      <div className="max-w-md space-y-4">
        <FarmTracerLogo variant="compact" size="sm" />
        <p className="text-sm leading-relaxed text-slate-600">
          Cold-chain and food traceability from post-harvest storage through transit and processing to the shelf. Built for SKH029
          cold-chain logistics, SKH030 solar smart storage and SKH031 digital traceability.
        </p>
        <LedgerStatus />
      </div>
      <ul className="grid content-start sm:grid-cols-2 sm:gap-x-6">
        {DEMOS.map(({ id, name }) => (
          <li key={id}>
            <button
              onClick={() => onSelectBatch(id)}
              className="group flex w-full items-center justify-between gap-3 border-b border-slate-300/50 py-3 text-left text-sm transition-colors hover:text-emerald-700"
            >
              <span>
                {name}
                <span className="block text-xs text-slate-500">{id}</span>
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-slate-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
    <p className="px-1 pt-6 text-xs text-slate-500 sm:px-3">
      © 2026 FarmTracer. Hackathon prototype: scores are a transparent demo model, not a regulatory certification.
    </p>
  </footer>
);
