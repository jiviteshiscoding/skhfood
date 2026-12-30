import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Batch } from '../../types';
import { traceService } from '../../services/traceService';
import { useBackendState } from '../../lib/backendState';
import { ComponentSkeleton } from '../common/LoadingStates';
import { BatchCard } from './BatchCard';

type Filter = 'all' | 'moving' | 'stored' | 'problem';

const FILTERS: { id: Filter; label: string; test: (b: Batch) => boolean }[] = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'moving', label: 'In the chain', test: (b) => ['ACTIVE', 'IN_TRANSIT', 'TRANSFORMED', 'RETAILED'].includes(b.status) },
  { id: 'stored', label: 'In cold storage', test: (b) => b.status === 'STORED' },
  { id: 'problem', label: 'Recalled or flagged', test: (b) => b.status === 'RECALLED' || !!b.contaminationFlag?.flagged },
];

export const DemoBatchesListView: React.FC<{ onSelectBatch: (batchId: string) => void }> = ({ onSelectBatch }) => {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const backend = useBackendState();

  useEffect(() => {
    let stale = false;
    const load = () => traceService.getAllBatches().then((all) => !stale && setBatches(all));
    void load();
    const unsubscribe = traceService.subscribe(load);
    return () => {
      stale = true;
      unsubscribe();
    };
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const { test } = FILTERS.find((f) => f.id === filter)!;
    return batches?.filter((b) => test(b) && (!q || [b.batchId, b.productName, b.origin, b.originFarmerName].some((v) => v?.toLowerCase().includes(q))));
  }, [batches, query, filter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-5 px-1 pt-2 sm:px-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-4xl font-normal tracking-[-0.035em] sm:text-6xl">Batches</h1>
          <p className="mt-2 text-slate-600">
            {!batches
              ? 'Loading'
              : backend === 'unreachable'
                ? `${batches.length} saved copies. The database can't be reached right now.`
                : `${batches.length} on the ledger. Open one to follow it home.`}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="flex h-12 items-center rounded-full bg-white pl-4 pr-2 focus-within:ring-4 focus-within:ring-emerald-500/25">
            <Search className="size-4 shrink-0 text-slate-500" />
            <span className="sr-only">Search batches</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Product, farmer or ID" className="min-w-0 flex-1 bg-transparent px-3 text-sm placeholder:text-slate-500 focus:outline-none" />
          </label>
          <div className="ft-rail flex rounded-full bg-white p-1" role="group" aria-label="Filter">
            {FILTERS.map(({ id, label }) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={`h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-sm transition-colors ${filter === id ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {!shown ? (
        <ComponentSkeleton type="card" count={6} />
      ) : shown.length === 0 ? (
        <p className="ft-surface rounded-[1.75rem] p-12 text-center text-slate-600">Nothing matches. Try another word or choose All.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((batch) => (
            <li key={batch.batchId}>
              <BatchCard batch={batch} onOpen={onSelectBatch} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
