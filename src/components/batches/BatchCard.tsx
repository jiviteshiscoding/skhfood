import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { Batch } from '../../types';
import { StatusBadge } from '../common/StatusBadge';

export const BatchCard: React.FC<{ batch: Batch; onOpen: (batchId: string) => void }> = ({ batch, onOpen }) => (
  <button
    id={`demo-registry-card-${batch.batchId}`}
    onClick={() => onOpen(batch.batchId)}
    className="ft-surface group flex h-full w-full flex-col rounded-[1.75rem] p-6 text-left transition-transform duration-500 ease-glide hover:-translate-y-1"
  >
    <span className="flex items-start justify-between gap-3">
      <span className={`text-5xl font-light tracking-[-0.06em] ${batch.scoreBreakdown.totalScore < 70 ? 'text-rose-700' : 'text-emerald-700'}`}>
        {batch.scoreBreakdown.totalScore}
      </span>
      <span className="grid size-11 place-items-center rounded-full bg-slate-100 transition-[background-color,rotate] duration-300 group-hover:rotate-45 group-hover:bg-sun-400">
        <ArrowUpRight className="size-5" />
      </span>
    </span>
    <span className="mt-6 text-lg font-medium leading-snug">{batch.productName}</span>
    <span className="mt-1 flex-1 text-sm text-slate-600">{batch.originFarmerName}</span>
    <span className="mt-5 flex items-center justify-between gap-2 text-sm text-slate-600">
      {batch.batchId}
      <StatusBadge status={batch.status} size="sm" />
    </span>
  </button>
);
